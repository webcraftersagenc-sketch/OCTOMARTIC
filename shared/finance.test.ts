import { describe, expect, it } from 'vitest';
import { deliveryUnit, planBusiness, rate, simulateFunnel } from './finance';

describe('finance calculators', () => {
  it('simulates the COD funnel', () => {
    const r = simulateFunnel({ leads: 100, confirmRate: 60, deliveryRate: 75, costPerLead: 200, price: 3500, productCost: 1200, deliveryCost: 0, returnFee: 200, confirmCost: 50 });
    expect(r.confirmed).toBe(60);
    expect(r.delivered).toBe(45);
    expect(r.returned).toBe(15);
    expect(r.revenue).toBe(157500);
    expect(r.totalCost).toBe(20000 + 54000 + 3000 + 3000);
    expect(r.profit).toBe(157500 - 80000);
    // Break-even: everything except ads, spread over the leads.
    expect(r.maxCostPerLead).toBeCloseTo((157500 - 60000) / 100);
    expect(r.costPerDelivered).toBeCloseTo(20000 / 45);
  });

  it('computes per-parcel delivery economics and the break-even rate', () => {
    const r = deliveryUnit({ price: 3000, productCost: 1500, customerFee: 400, carrierFee: 500, returnFee: 200, deliveryRate: 70 });
    expect(r.profitPerDelivered).toBe(1400);
    expect(r.profitPerShipped).toBeCloseTo(0.7 * 1400 - 0.3 * 200);
    expect(r.breakEvenRate).toBeCloseTo((200 / 1600) * 100);
    expect(deliveryUnit({ price: 100, productCost: 500, customerFee: 0, carrierFee: 0, returnFee: 0, deliveryRate: 90 }).breakEvenRate).toBeNull();
  });

  it('plans the orders and ad budget needed for a monthly target', () => {
    const r = planBusiness({ fixedCosts: [40000, 20000], targetProfit: 100000, profitPerDelivered: 1000, confirmRate: 50, deliveryRate: 80, costPerLead: 150, workDays: 25 });
    expect(r.fixedTotal).toBe(60000);
    expect(r.deliveredPerMonth).toBe(160);
    expect(r.deliveredPerDay).toBeCloseTo(6.4);
    expect(r.confirmedPerDay).toBeCloseTo(8);
    expect(r.leadsPerDay).toBeCloseTo(16);
    expect(r.adBudgetPerMonth).toBeCloseTo(16 * 25 * 150);
    expect(r.breakEvenDelivered).toBe(60);
    expect(planBusiness({ fixedCosts: [], targetProfit: 1, profitPerDelivered: 0, confirmRate: 50, deliveryRate: 50, costPerLead: 1, workDays: 26 }).deliveredPerMonth).toBeNull();
  });

  it('returns null rates for empty data', () => {
    expect(rate(1, 0)).toBeNull();
    expect(rate(1, 4)).toBe(25);
  });
});
