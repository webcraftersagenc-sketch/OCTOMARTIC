import { z } from 'zod';
import { guessStatus } from '../guess';
import { isRecord, parseDate, requestJson, str } from '../http';
import { CarrierError, type PlatformAdapter } from '../types';

/**
 * ZR Express (new platform). GET {base}/api/v1/parcels/{tracking}/state-history
 * with X-Api-Key and X-Tenant headers. State names are camelCase ("outForDelivery").
 */
export const zrCredentialsSchema = z.object({
  apiKey: z.string().trim().min(10),
  tenantId: z.string().trim().min(4),
});
export type ZrCredentials = z.infer<typeof zrCredentialsSchema>;

export const zrAdapter: PlatformAdapter<ZrCredentials> = {
  platform: 'zr',
  credentialFields: [
    { key: 'apiKey', secret: true },
    { key: 'tenantId', secret: false },
  ],
  parseCredentials: (raw) => zrCredentialsSchema.parse(raw),
  normalizeStatus: guessStatus,
  async trackParcel(trackingId, creds, { baseUrl, fetchFn }) {
    const body = await requestJson(
      fetchFn,
      `${baseUrl}/api/v1/parcels/${encodeURIComponent(trackingId)}/state-history`,
      { headers: { 'X-Api-Key': creds.apiKey, 'X-Tenant': creds.tenantId } },
      'ZR Express',
    );
    const history = Array.isArray(body) ? body.filter(isRecord) : [];
    const last = history.reduce<Record<string, unknown> | undefined>(
      (acc, h) => (!acc || (parseDate(str(h.createdAt)) ?? 0) >= (parseDate(str(acc.createdAt)) ?? 0) ? h : acc),
      undefined,
    );
    const state = last && isRecord(last.newState) ? last.newState : null;
    const raw = state ? str(state.name) : '';
    if (!raw) throw new CarrierError(`Parcel ${trackingId} not found`, 'not_found');
    return { rawStatus: raw, occurredAt: parseDate(str(last?.createdAt)) };
  },
};
