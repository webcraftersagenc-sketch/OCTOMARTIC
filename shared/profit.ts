/**
 * Per-product profit calculator for COD campaigns. All money in DZD.
 */
export type CostBasis = 'per_confirmed' | 'per_delivered';

export interface ProfitInput {
  sellingPrice: number; // per unit
  purchasePrice: number; // per unit
  deliveredUnits: number;
  confirmedOrders: number;
  deliveredOrders: number;
  returnedOrders: number;
  deliveryExpenses: number; // total net delivery cost borne by the merchant
  returnFeePerOrder: number;
  adsCostUsd: number;
  usdToDzd: number;
  adsCostDzd: number;
  influencerCost: number;
  confirmationCost: number;
  confirmationBasis: CostBasis;
  packagingCost: number;
  packagingBasis: CostBasis;
  trackingCost: number; // total
  otherCosts: readonly number[];
}

export interface ProfitResult {
  totalIncome: number;
  expenses: {
    products: number;
    delivery: number;
    returns: number;
    ads: number;
    influencer: number;
    confirmation: number;
    packaging: number;
    tracking: number;
    other: number;
  };
  totalExpenses: number;
  profit: number;
  profitPerUnit: number | null;
  adsPerConfirmedOrder: number | null;
  adsPerDeliveredOrder: number | null;
  roiPercent: number | null;
}

const nonNeg = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export function calculateProfit(input: ProfitInput): ProfitResult {
  const confirmed = nonNeg(input.confirmedOrders);
  const delivered = nonNeg(input.deliveredOrders);
  const units = nonNeg(input.deliveredUnits);
  const basisCount = (b: CostBasis) => (b === 'per_confirmed' ? confirmed : delivered);

  const ads = nonNeg(input.adsCostUsd) * nonNeg(input.usdToDzd) + nonNeg(input.adsCostDzd);
  const expenses = {
    products: nonNeg(input.purchasePrice) * units,
    delivery: nonNeg(input.deliveryExpenses),
    returns: nonNeg(input.returnFeePerOrder) * nonNeg(input.returnedOrders),
    ads,
    influencer: nonNeg(input.influencerCost),
    confirmation: nonNeg(input.confirmationCost) * basisCount(input.confirmationBasis),
    packaging: nonNeg(input.packagingCost) * basisCount(input.packagingBasis),
    tracking: nonNeg(input.trackingCost),
    other: input.otherCosts.reduce((sum, c) => sum + nonNeg(c), 0),
  };

  const totalIncome = nonNeg(input.sellingPrice) * units;
  const totalExpenses = Object.values(expenses).reduce((a, b) => a + b, 0);
  const profit = totalIncome - totalExpenses;
  const roi = ratio(profit, totalExpenses);

  return {
    totalIncome,
    expenses,
    totalExpenses,
    profit,
    profitPerUnit: ratio(profit, units),
    adsPerConfirmedOrder: ratio(ads, confirmed),
    adsPerDeliveredOrder: ratio(ads, delivered),
    roiPercent: roi === null ? null : roi * 100,
  };
}

export const EMPTY_PROFIT_INPUT: ProfitInput = {
  sellingPrice: 0,
  purchasePrice: 0,
  deliveredUnits: 0,
  confirmedOrders: 0,
  deliveredOrders: 0,
  returnedOrders: 0,
  deliveryExpenses: 0,
  returnFeePerOrder: 0,
  adsCostUsd: 0,
  usdToDzd: 0,
  adsCostDzd: 0,
  influencerCost: 0,
  confirmationCost: 0,
  confirmationBasis: 'per_confirmed',
  packagingCost: 0,
  packagingBasis: 'per_confirmed',
  trackingCost: 0,
  otherCosts: [],
};
