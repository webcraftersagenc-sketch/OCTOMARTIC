import { describe, expect, it } from 'vitest';
import { calculateProfit, EMPTY_PROFIT_INPUT, type ProfitInput } from './profit';

const base: ProfitInput = {
  ...EMPTY_PROFIT_INPUT,
  sellingPrice: 3000,
  purchasePrice: 1000,
  deliveredUnits: 80,
  confirmedOrders: 100,
  deliveredOrders: 80,
  returnedOrders: 20,
  deliveryExpenses: 8000,
  returnFeePerOrder: 200,
  adsCostUsd: 100,
  usdToDzd: 250,
  adsCostDzd: 5000,
  influencerCost: 10000,
  confirmationCost: 50,
  confirmationBasis: 'per_confirmed',
  packagingCost: 30,
  packagingBasis: 'per_delivered',
  trackingCost: 1000,
  otherCosts: [500, 500],
};

describe('calculateProfit', () => {
  it('computes income, expenses, profit and ratios', () => {
    const r = calculateProfit(base);
    expect(r.totalIncome).toBe(240_000);
    expect(r.expenses).toEqual({
      products: 80_000,
      delivery: 8_000,
      returns: 4_000,
      ads: 30_000,
      influencer: 10_000,
      confirmation: 5_000,
      packaging: 2_400,
      tracking: 1_000,
      other: 1_000,
    });
    expect(r.totalExpenses).toBe(141_400);
    expect(r.profit).toBe(98_600);
    expect(r.profitPerUnit).toBeCloseTo(1232.5);
    expect(r.adsPerConfirmedOrder).toBe(300);
    expect(r.adsPerDeliveredOrder).toBe(375);
    expect(r.roiPercent).toBeCloseTo(69.73, 2);
  });

  it('switches cost basis between confirmed and delivered orders', () => {
    const r = calculateProfit({ ...base, confirmationBasis: 'per_delivered', packagingBasis: 'per_confirmed' });
    expect(r.expenses.confirmation).toBe(4_000);
    expect(r.expenses.packaging).toBe(3_000);
  });

  it('returns null ratios instead of dividing by zero', () => {
    const r = calculateProfit(EMPTY_PROFIT_INPUT);
    expect(r.profit).toBe(0);
    expect(r.profitPerUnit).toBeNull();
    expect(r.adsPerConfirmedOrder).toBeNull();
    expect(r.adsPerDeliveredOrder).toBeNull();
    expect(r.roiPercent).toBeNull();
  });

  it('ignores negative and non-finite inputs', () => {
    const r = calculateProfit({ ...EMPTY_PROFIT_INPUT, sellingPrice: -5, deliveredUnits: Number.NaN, otherCosts: [-100, 50] });
    expect(r.totalIncome).toBe(0);
    expect(r.expenses.other).toBe(50);
  });
});
