import { z } from 'zod';
import { withGuess } from '../guess';
import { isRecord, parseDate, requestJson, str } from '../http';
import { buildStatusMap } from '../statusMap';
import { CarrierError, type PlatformAdapter } from '../types';

/**
 * Procolis platform (ZR Express legacy, ABEX, Colilog, Flash Delivery, Leopard).
 * POST {base}/lire {"Colis":[{"Tracking":X}]} with `token` and `key` headers.
 */
export const PROCOLIS_STATUS_TABLE = {
  not_shipped: ['en preparation', 'en traitement pret a expedie'],
  shipped: [],
  in_transit: ['dispatcher', 'au bureau', 'reporte', 'sd reporte', 'sd en attente du client'],
  out_for_delivery: ['en livraison', 'a relance', 'appel sans reponse 1', 'appel sans reponse 2', 'appel sans reponse 3', 'sd appel sans reponse 1', 'sd appel sans reponse 2', 'sd appel sans reponse 3'],
  delivered: ['livree', 'colis livree', 'livree [ encaisser ]', 'echange'],
  returned: ['annuler par le client', 'retour de dispatche', 'retour livreur', 'retour navette', 'retour stock', 'sd annuler 3x', 'sd annuler par le client'],
  failed: [],
} as const;

export const procolisCredentialsSchema = z.object({
  token: z.string().trim().min(1),
  key: z.string().trim().min(1),
});
export type ProcolisCredentials = z.infer<typeof procolisCredentialsSchema>;

export const procolisAdapter: PlatformAdapter<ProcolisCredentials> = {
  platform: 'procolis',
  credentialFields: [
    { key: 'token', secret: true },
    { key: 'key', secret: true },
  ],
  parseCredentials: (raw) => procolisCredentialsSchema.parse(raw),
  normalizeStatus: withGuess(buildStatusMap(PROCOLIS_STATUS_TABLE)),
  async trackParcel(trackingId, creds, { baseUrl, fetchFn }) {
    const body = await requestJson(
      fetchFn,
      `${baseUrl}/lire`,
      { method: 'POST', headers: { token: creds.token, key: creds.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ Colis: [{ Tracking: trackingId }] }) },
      'Procolis',
    );
    const rows: unknown[] = isRecord(body) ? (Array.isArray(body.Colis) ? body.Colis : [body]) : Array.isArray(body) ? body : [];
    const row = rows.find((r): r is Record<string, unknown> => isRecord(r) && str(r.Tracking) === trackingId);
    const raw = row ? str(row.Situation) : '';
    if (!row || !raw) throw new CarrierError(`Parcel ${trackingId} not found`, 'not_found');
    return { rawStatus: raw, occurredAt: parseDate(str(row.DateH_Action)) };
  },
};
