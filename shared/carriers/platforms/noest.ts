import { z } from 'zod';
import { withGuess } from '../guess';
import { isRecord, parseDate, requestJson, rowForTracking, str } from '../http';
import { buildStatusMap } from '../statusMap';
import { CarrierError, type PlatformAdapter } from '../types';

/**
 * NOEST Express. POST {base}/api/public/get/trackings/info with a Bearer api_token,
 * and api_token + user_guid in the JSON body. Rows have an `activity` list with `event_key`.
 */
export const NOEST_STATUS_TABLE = {
  not_shipped: ['upload', 'customer validation'],
  shipped: ['validation collect colis', 'pickedup'],
  in_transit: ['validation reception admin', 'validation reception', 'sent to redispatch', 'return redispatched to livraison', 'colis suspendu'],
  out_for_delivery: ['fdr activated', 'nouvel tentative asked by customer'],
  delivered: ['livre', 'livred'],
  returned: ['return asked by customer', 'return asked by hub', 'retour dispatched to partenaires', 'return dispatched to partenaire', 'colis retour transmit to partner', 'livraison echoue recu', 'return validated by partener', 'return dispatched to warehouse'],
  failed: [],
} as const;

export const noestCredentialsSchema = z.object({
  apiToken: z.string().trim().min(10),
  userGuid: z.string().trim().min(6),
});
export type NoestCredentials = z.infer<typeof noestCredentialsSchema>;

export const noestAdapter: PlatformAdapter<NoestCredentials> = {
  platform: 'noest',
  credentialFields: [
    { key: 'apiToken', secret: true },
    { key: 'userGuid', secret: false },
  ],
  parseCredentials: (raw) => noestCredentialsSchema.parse(raw),
  // Raw values are snake-ish event keys ("validation_reception"); fold underscores first.
  normalizeStatus: (() => {
    const exact = withGuess(buildStatusMap(NOEST_STATUS_TABLE));
    return (raw: string) => exact(raw.replace(/_/g, ' '));
  })(),
  async trackParcel(trackingId, creds, { baseUrl, fetchFn }) {
    const body = await requestJson(
      fetchFn,
      `${baseUrl}/api/public/get/trackings/info`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${creds.apiToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_token: creds.apiToken, user_guid: creds.userGuid, trackings: [trackingId] }),
      },
      'NOEST',
    );
    const row = rowForTracking(body, trackingId);
    const activity = row && Array.isArray(row.activity) ? row.activity.filter(isRecord) : [];
    const last = activity.at(-1);
    if (!last) throw new CarrierError(`Parcel ${trackingId} not found`, 'not_found');
    const raw = str(last.event_key) || str(last.status) || str(last.event);
    if (!raw) throw new CarrierError(`Parcel ${trackingId} has no status yet`, 'not_found');
    return {
      rawStatus: raw,
      occurredAt: parseDate(str(last.date) || str(last.created_at)),
      location: str(last.commune) || undefined,
    };
  },
};
