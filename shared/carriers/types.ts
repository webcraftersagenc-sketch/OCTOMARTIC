import type { ShippingStatus } from '../statuses';

/** API families: every delivery company runs on one of these. */
export const PLATFORMS = ['yalidine', 'ecotrack', 'procolis', 'noest', 'maystro', 'zr'] as const;
export type PlatformId = (typeof PLATFORMS)[number];

/** A delivery company key from the catalog (e.g. "yalidine", "dhd", "noest"). */
export type CarrierId = string;

export interface TrackingResult {
  rawStatus: string;
  occurredAt?: number;
  location?: string;
}

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface CredentialField {
  key: string;
  /** Hidden in the form (tokens, keys). */
  secret: boolean;
}

export interface TrackContext {
  baseUrl: string;
  fetchFn: FetchFn;
}

/**
 * One adapter per API platform. Implementations must be pure apart from `fetch`,
 * so they run in Convex actions and in unit tests with a fake fetch.
 */
export interface PlatformAdapter<Credentials> {
  platform: PlatformId;
  credentialFields: readonly CredentialField[];
  parseCredentials(raw: unknown): Credentials;
  trackParcel(trackingId: string, credentials: Credentials, ctx: TrackContext): Promise<TrackingResult>;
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
