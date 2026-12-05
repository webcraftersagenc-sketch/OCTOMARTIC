import { z } from 'zod';
import { withGuess } from '../guess';
import { isRecord, requestJson, rowForTracking, parseDate, str } from '../http';
import { buildStatusMap } from '../statusMap';
import { CarrierError, type PlatformAdapter } from '../types';

/**
 * Yalidine platform (Yalidine, Guepex, Yalitec, Economiqua, Easy & Speed, WeCan).
 * GET {base}/v1/parcels/{tracking} with X-API-ID / X-API-TOKEN headers.
 */
export const YALIDINE_STATUS_TABLE = {
  not_shipped: ['En préparation', 'Pas encore expédié', 'A vérifier', 'Pas encore ramassé', 'Prêt à expédier'],
  shipped: ['Ramassé', 'Expédié'],
  in_transit: ['Transfert', 'Centre', 'Vers Wilaya', 'Reçu à Wilaya', 'En localisation', 'Vers station', 'En attente', 'Bloqué', 'Débloqué', 'Prêt pour livreur'],
  out_for_delivery: ['Sorti en livraison', 'En attente du client', 'En alerte', 'Tentative échouée'],
  delivered: ['Livré'],
  returned: ['Retour vers centre', 'Retourné au centre', 'Retour transfert', 'Retour groupé', 'Retour à retirer', 'Retour vers vendeur', 'Retourné au vendeur'],
  failed: ['Echèc livraison', 'Echec livraison', 'Échec livraison', 'Echange échoué'],
} as const;

export const yalidineCredentialsSchema = z.object({
  apiId: z.string().trim().min(1),
  apiToken: z.string().trim().min(1),
});
export type YalidineCredentials = z.infer<typeof yalidineCredentialsSchema>;

export const YALIDINE_API = 'https://api.yalidine.app';

export const yalidineAdapter: PlatformAdapter<YalidineCredentials> = {
  platform: 'yalidine',
  credentialFields: [
    { key: 'apiId', secret: false },
    { key: 'apiToken', secret: true },
  ],
  parseCredentials: (raw) => yalidineCredentialsSchema.parse(raw),
  normalizeStatus: withGuess(buildStatusMap(YALIDINE_STATUS_TABLE)),
  async trackParcel(trackingId, creds, { baseUrl, fetchFn }) {
    const body = await requestJson(
      fetchFn,
      `${baseUrl}/v1/parcels/${encodeURIComponent(trackingId)}`,
      { headers: { 'X-API-ID': creds.apiId, 'X-API-TOKEN': creds.apiToken } },
      'Yalidine',
    );
    const parcel = rowForTracking(body, trackingId) ?? (isRecord(body) && Array.isArray(body.data) && body.data.length === 1 && isRecord(body.data[0]) ? body.data[0] : null);
    const raw = parcel ? str(parcel.last_status) : '';
    if (!parcel || !raw) throw new CarrierError(`Parcel ${trackingId} not found`, 'not_found');
    return {
      rawStatus: raw,
      occurredAt: parseDate(str(parcel.date_last_status)),
      location: str(parcel.to_wilaya_name) || undefined,
    };
  },
};
