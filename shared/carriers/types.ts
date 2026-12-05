import type { ShippingStatus } from '../statuses';

export type CarrierId = 'yalidine';

export interface TrackingResult {
  rawStatus: string;
  occurredAt?: number;
  location?: string;
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * One adapter per delivery company. Implementations must be pure apart from `fetch`,
 * so they run in Convex actions and in unit tests with a fake fetch.
 */
export interface CarrierAdapter<Credentials> {
  id: CarrierId;
  parseCredentials(raw: unknown): Credentials;
  trackParcel(trackingId: string, credentials: Credentials, fetchFn: FetchFn): Promise<TrackingResult>;
  /** Maps a raw carrier status to ours; null when unknown (keep previous status). */
  normalizeStatus(raw: string): ShippingStatus | null;
}

export class CarrierError extends Error {
  constructor(
    message: string,
    readonly kind: 'auth' | 'not_found' | 'rate_limited' | 'network' | 'bad_response',
  ) {
    super(message);
    this.name = 'CarrierError';
  }
}
