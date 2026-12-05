import { describe, expect, it } from 'vitest';
import { failureBackoff, nextCallAt, trackingInterval } from './scheduling';

const settings = { maxCallAttempts: 3, retryDelayMinutes: [30, 120, 1440] };
const now = 1_000_000;

describe('nextCallAt', () => {
  it('uses the delay matching the attempt number', () => {
    expect(nextCallAt(now, 1, settings)).toBe(now + 30 * 60_000);
    expect(nextCallAt(now, 2, settings)).toBe(now + 120 * 60_000);
  });
  it('stops at the max attempts', () => {
    expect(nextCallAt(now, 3, settings)).toBeNull();
    expect(nextCallAt(now, 4, settings)).toBeNull();
  });
  it('reuses the last delay when there are more attempts than delays', () => {
    expect(nextCallAt(now, 4, { maxCallAttempts: 10, retryDelayMinutes: [10, 20] })).toBe(now + 20 * 60_000);
  });
  it('falls back to defaults when delays are empty', () => {
    expect(nextCallAt(now, 1, { maxCallAttempts: 3, retryDelayMinutes: [] })).toBe(now + 30 * 60_000);
  });
});

describe('trackingInterval', () => {
  it('stops polling terminal statuses', () => {
    expect(trackingInterval('delivered')).toBeNull();
    expect(trackingInterval('returned')).toBeNull();
  });
  it('polls out-for-delivery more often than in-transit', () => {
    expect(trackingInterval('out_for_delivery') ?? Infinity).toBeLessThan(trackingInterval('in_transit') ?? 0);
  });
});

describe('failureBackoff', () => {
  it('doubles and caps', () => {
    expect(failureBackoff(1)).toBe(5 * 60_000);
    expect(failureBackoff(2)).toBe(10 * 60_000);
    expect(failureBackoff(3)).toBe(20 * 60_000);
    expect(failureBackoff(50)).toBe(12 * 3_600_000);
    expect(failureBackoff(0)).toBe(5 * 60_000);
  });
});
