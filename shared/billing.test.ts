import { describe, expect, it } from 'vitest';
import { isBillingMonths, isMethodConfigured, PAYEE, PAYMENT_METHODS, planById, quoteDzd, quoteUsdt, PLANS } from './billing';

describe('billing', () => {
  it('quotes the monthly price with longer-period discounts', () => {
    const starter = planById('starter');
    expect(starter).toBeDefined();
    if (!starter) return;
    expect(quoteDzd(starter, 1)).toBe(2900);
    expect(quoteDzd(starter, 3)).toBe(Math.round(2900 * 3 * 0.95));
    expect(quoteDzd(starter, 12)).toBe(Math.round(2900 * 12 * 0.85));
  });

  it('has no quote for contact-us plans', () => {
    const business = PLANS.find((p) => p.price === null);
    expect(business && quoteDzd(business, 1)).toBeNull();
  });

  it('accepts only the offered durations', () => {
    expect(isBillingMonths(1)).toBe(true);
    expect(isBillingMonths(12)).toBe(true);
    expect(isBillingMonths(2)).toBe(false);
    expect(planById('nope')).toBeUndefined();
  });
});

describe('payment methods', () => {
  it('quotes USDT rounded up to the cent', () => {
    const usdt = quoteUsdt(2900);
    expect(usdt).not.toBeNull();
    expect((usdt ?? 0) * PAYEE.dzdPerUsdt).toBeGreaterThanOrEqual(2900);
    expect(Math.round((usdt ?? 0) * 100)).toBe((usdt ?? 0) * 100);
  });

  it('enables every method that has payee details', () => {
    for (const m of PAYMENT_METHODS) expect(isMethodConfigured(m)).toBe(true);
  });
});
