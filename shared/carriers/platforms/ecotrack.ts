import { z } from 'zod';
import { withGuess } from '../guess';
import { isRecord, parseDate, requestJson, rowForTracking, str } from '../http';
import { buildStatusMap } from '../statusMap';
import { CarrierError, type PlatformAdapter } from '../types';

/**
 * EcoTrack platform: ~80 companies, each at its own host (e.g. https://dhd.ecotrack.dz).
 * GET {base}/api/v1/get/trackings/info?trackings[]=X with a Bearer token.
 * The answer is keyed by tracking; each row has an `activity` list (oldest first).
 */
export const ECOTRACK_STATUS_TABLE = {
  not_shipped: ['order information received by carrier', 'notification on order', 'en preparation', 'en preparation stock', 'prete a expedier', 'en ramassage'],
  shipped: ['picked', 'accepted by carrier'],
  in_transit: ['vers hub', 'en hub', 'vers wilaya', 'suspendu'],
  out_for_delivery: ['dispatched to driver', 'en livraison', 'attempt delivery'],
  delivered: ['livred', 'livre', 'encaissed', 'payed', 'livre non encaisse', 'encaisse non paye', 'paiements prets', 'paye et archive'],
  returned: ['return asked', 'return in transit', 'return received', 'retour chez livreur', 'retour transit entrepot', 'retour en traitement', 'retour recu', 'retour archive'],
  failed: ['annule'],
} as const;

export const ecotrackCredentialsSchema = z.object({ apiToken: z.string().trim().min(10) });
export type EcotrackCredentials = z.infer<typeof ecotrackCredentialsSchema>;

export const ecotrackAdapter: PlatformAdapter<EcotrackCredentials> = {
  platform: 'ecotrack',
  credentialFields: [{ key: 'apiToken', secret: true }],
  parseCredentials: (raw) => ecotrackCredentialsSchema.parse(raw),
  normalizeStatus: withGuess(buildStatusMap(ECOTRACK_STATUS_TABLE)),
  async trackParcel(trackingId, creds, { baseUrl, fetchFn }) {
    const q = new URLSearchParams();
    q.append('trackings[]', trackingId);
    const body = await requestJson(fetchFn, `${baseUrl}/api/v1/get/trackings/info?${q.toString()}`, { headers: { Authorization: `Bearer ${creds.apiToken}` } }, 'EcoTrack');
    const row = rowForTracking(body, trackingId);
    if (!row) throw new CarrierError(`Parcel ${trackingId} not found`, 'not_found');
    const activity = Array.isArray(row.activity) ? row.activity.filter(isRecord) : [];
    const last = activity.at(-1);
    const raw = last ? str(last.status) : str(row.status);
    if (!raw) throw new CarrierError(`Parcel ${trackingId} has no status yet`, 'not_found');
    return {
      rawStatus: raw,
      occurredAt: last ? parseDate(`${str(last.date)} ${str(last.time)}`) : undefined,
      location: last ? str(last.station) || str(last.scanLocation) || undefined : undefined,
    };
  },
};
