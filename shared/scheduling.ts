import type { ShippingStatus } from './statuses';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const DEFAULT_RETRY_DELAYS_MINUTES: readonly number[] = [30, 120, 24 * 60];
export const DEFAULT_MAX_CALL_ATTEMPTS = 3;

/**
 * When should the next call happen after an unanswered attempt?
 * `attemptsSoFar` includes the attempt that just failed.
 * Returns null when the maximum is reached (auto-retry stops).
 */
export function nextCallAt(
  now: number,
  attemptsSoFar: number,
  settings: { maxCallAttempts: number; retryDelayMinutes: readonly number[] },
): number | null {
  if (attemptsSoFar >= settings.maxCallAttempts) return null;
  const delays = settings.retryDelayMinutes.length > 0 ? settings.retryDelayMinutes : DEFAULT_RETRY_DELAYS_MINUTES;
  const idx = Math.min(Math.max(attemptsSoFar - 1, 0), delays.length - 1);
  return now + (delays[idx] ?? 60) * MINUTE;
}

export const TERMINAL_SHIPPING: ReadonlySet<ShippingStatus> = new Set(['delivered', 'returned']);

/** Base polling interval per shipping status; null = stop polling. */
export function trackingInterval(status: ShippingStatus): number | null {
  switch (status) {
    case 'delivered':
    case 'returned':
      return null;
    case 'out_for_delivery':
      return 1 * HOUR;
    case 'not_shipped':
      return 6 * HOUR;
    case 'failed':
      return 6 * HOUR;
    default:
      return 3 * HOUR;
  }
}

/** Exponential backoff for failed carrier/API calls: 5m, 10m, 20m … capped at 12h. */
export function failureBackoff(consecutiveFailures: number): number {
  const n = Math.max(consecutiveFailures, 1);
  return Math.min(5 * MINUTE * 2 ** (n - 1), 12 * HOUR);
}

/** A shipment with no status change for this long is flagged as stalled ("lost"). */
export const STALLED_AFTER_MS = 5 * 24 * HOUR;
