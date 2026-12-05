import { z } from 'zod';
import { buildStatusMap } from './statusMap';
import { CarrierError, type CarrierAdapter } from './types';

/**
 * Yalidine raw statuses (French, as returned by the API) → our shipping statuses.
 * The single place where Yalidine's vocabulary is translated.
 */
export const YALIDINE_STATUS_TABLE = {
  not_shipped: ['En préparation', 'Pas encore expédié', 'A vérifier', 'Pas encore ramassé', 'Prêt à expédier'],
  shipped: ['Ramassé', 'Expédié'],
  in_transit: ['Transfert', 'Centre', 'Vers Wilaya', 'Reçu à Wilaya', 'En localisation', 'Vers station', 'En attente'],
  out_for_delivery: ['Sorti en livraison', 'En attente du client', 'En alerte', 'Tentative échouée'],
  delivered: ['Livré'],
  returned: [
    'Retour vers centre',
    'Retourné au centre',
    'Retour transfert',
    'Retour groupé',
    'Retour à retirer',
    'Retour vers vendeur',
    'Retourné au vendeur',
  ],
  failed: ['Echèc livraison', 'Echec livraison', 'Échec livraison', 'Echange échoué'],
} as const;

const normalize = buildStatusMap(YALIDINE_STATUS_TABLE);

export const yalidineCredentialsSchema = z.object({
  apiId: z.string().trim().min(1),
  apiToken: z.string().trim().min(1),
});
export type YalidineCredentials = z.infer<typeof yalidineCredentialsSchema>;

const parcelResponse = z.object({
  data: z
    .array(
      z.object({
        tracking: z.string(),
        last_status: z.string().nullish(),
        date_last_status: z.string().nullish(),
        to_wilaya_name: z.string().nullish(),
      }),
    )
    .default([]),
});

export const YALIDINE_API = 'https://api.yalidine.app/v1';

export const yalidineAdapter: CarrierAdapter<YalidineCredentials> = {
  id: 'yalidine',
  parseCredentials: (raw) => yalidineCredentialsSchema.parse(raw),
  normalizeStatus: normalize,
  async trackParcel(trackingId, creds, fetchFn) {
    let res: Response;
    try {
      res = await fetchFn(`${YALIDINE_API}/parcels/${encodeURIComponent(trackingId)}`, {
        headers: { 'X-API-ID': creds.apiId, 'X-API-TOKEN': creds.apiToken, Accept: 'application/json' },
      });
    } catch (e) {
      throw new CarrierError(`Network error: ${String(e)}`, 'network');
    }
    if (res.status === 401 || res.status === 403) throw new CarrierError('Invalid Yalidine credentials', 'auth');
    if (res.status === 429) throw new CarrierError('Yalidine rate limit', 'rate_limited');
    if (!res.ok) throw new CarrierError(`Yalidine HTTP ${res.status}`, 'bad_response');

    const parsed = parcelResponse.safeParse(await res.json().catch(() => null));
    if (!parsed.success) throw new CarrierError('Unexpected Yalidine response', 'bad_response');
    const parcel = parsed.data.data.find((p) => p.tracking === trackingId) ?? parsed.data.data[0];
    if (!parcel?.last_status) throw new CarrierError(`Parcel ${trackingId} not found`, 'not_found');

    const at = parcel.date_last_status ? Date.parse(parcel.date_last_status.replace(' ', 'T')) : Number.NaN;
    return {
      rawStatus: parcel.last_status,
      occurredAt: Number.isFinite(at) ? at : undefined,
      location: parcel.to_wilaya_name ?? undefined,
    };
  },
};
