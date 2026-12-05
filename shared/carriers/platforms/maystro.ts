import { z } from 'zod';
import { isRecord, parseDate, requestJson, str } from '../http';
import type { ShippingStatus } from '../../statuses';
import { CarrierError, type PlatformAdapter } from '../types';

/**
 * Maystro Delivery. GET {base}/orders/history_order/{orderId} with the raw token in Authorization.
 * The "tracking" is Maystro's order id; statuses are numeric codes.
 */
export const MAYSTRO_CODES: Record<string, { label: string; status: ShippingStatus }> = {
  '4': { label: 'Créé', status: 'not_shipped' },
  '5': { label: 'Ramassage demandé', status: 'not_shipped' },
  '6': { label: 'En traitement', status: 'not_shipped' },
  '8': { label: 'En attente de transit', status: 'in_transit' },
  '9': { label: 'En transit pour expédition', status: 'in_transit' },
  '10': { label: 'En transit pour retour', status: 'returned' },
  '11': { label: 'En attente', status: 'in_transit' },
  '12': { label: 'Rupture de stock', status: 'in_transit' },
  '15': { label: 'Prêt à expédier', status: 'shipped' },
  '22': { label: 'Assigné', status: 'out_for_delivery' },
  '31': { label: 'Expédié', status: 'out_for_delivery' },
  '32': { label: 'Alerté', status: 'out_for_delivery' },
  '41': { label: 'Livré', status: 'delivered' },
  '42': { label: 'Reporté', status: 'in_transit' },
  '50': { label: 'Annulé', status: 'failed' },
  '51': { label: 'Prêt à retourner', status: 'returned' },
  '52': { label: 'Récupéré par le magasin', status: 'returned' },
  '53': { label: 'Non reçu', status: 'failed' },
};
const BY_LABEL = new Map(Object.values(MAYSTRO_CODES).map((c) => [c.label, c.status]));

export const maystroCredentialsSchema = z.object({ apiToken: z.string().trim().min(10) });
export type MaystroCredentials = z.infer<typeof maystroCredentialsSchema>;

export const maystroAdapter: PlatformAdapter<MaystroCredentials> = {
  platform: 'maystro',
  credentialFields: [{ key: 'apiToken', secret: true }],
  parseCredentials: (raw) => maystroCredentialsSchema.parse(raw),
  // We store the French label as rawStatus; accept the numeric code too.
  normalizeStatus: (raw) => MAYSTRO_CODES[raw.trim()]?.status ?? BY_LABEL.get(raw.trim()) ?? null,
  async trackParcel(trackingId, creds, { baseUrl, fetchFn }) {
    const body = await requestJson(fetchFn, `${baseUrl}/orders/history_order/${encodeURIComponent(trackingId)}`, { headers: { Authorization: creds.apiToken } }, 'Maystro');
    const rows: unknown[] = Array.isArray(body) ? body : isRecord(body) ? ((Array.isArray(body.results) ? body.results : body.history) as unknown[] | undefined) ?? [] : [];
    const events = rows.filter(isRecord);
    // History may come newest-first; take the latest by date.
    const last = events.reduce<Record<string, unknown> | undefined>((acc, e) => {
      if (!acc) return e;
      return (parseDate(str(e.created_at)) ?? 0) >= (parseDate(str(acc.created_at)) ?? 0) ? e : acc;
    }, undefined);
    const code = last ? str(last.status) : '';
    if (!code) throw new CarrierError(`Order ${trackingId} not found`, 'not_found');
    return { rawStatus: MAYSTRO_CODES[code]?.label ?? code, occurredAt: parseDate(str(last?.created_at)) };
  },
};
