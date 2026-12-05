/**
 * COD planning formulas behind the finance calculators. Rates are 0–100 (%), money in DZD.
 * Pure and unit-tested; the UI only formats the results.
 */

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const pct = (n: number) => Math.min(100, pos(n)) / 100;
const div = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export interface FunnelInput {
  leads: number;
  confirmRate: number;
  deliveryRate: number;
  /** Ad cost per lead (order received). */
  costPerLead: number;
  price: number;
  productCost: number;
  /** Delivery cost the merchant pays per delivered order (after what the customer paid). */
  deliveryCost: number;
  /** Fee paid for each returned parcel. */
  returnFee: number;
  /** Confirmation agent cost per confirmed order. */
  confirmCost: number;
}

export interface FunnelResult {
  confirmed: number;
  delivered: number;
  returned: number;
  revenue: number;
  costs: { ads: number; products: number; delivery: number; returns: number; confirmation: number };
  totalCost: number;
  profit: number;
  profitPerDelivered: number | null;
  costPerConfirmed: number | null;
  costPerDelivered: number | null;
  /** Highest cost per lead that still breaks even (null if the product never profits). */
  maxCostPerLead: number | null;
}

/** Leads → confirmed → delivered, with what each stage costs. */
export function simulateFunnel(i: FunnelInput): FunnelResult {
  const leads = pos(i.leads);
  const confirmed = leads * pct(i.confirmRate);
  const delivered = confirmed * pct(i.deliveryRate);
  const returned = confirmed - delivered;
  const revenue = delivered * pos(i.price);
  const costs = {
    ads: leads * pos(i.costPerLead),
    products: delivered * pos(i.productCost),
    delivery: delivered * pos(i.deliveryCost),
    returns: returned * pos(i.returnFee),
    confirmation: confirmed * pos(i.confirmCost),
  };
  const totalCost = Object.values(costs).reduce((a, b) => a + b, 0);
  const profit = revenue - totalCost;
  const marginBeforeAds = revenue - (totalCost - costs.ads);
  return {
    confirmed,
    delivered,
    returned,
    revenue,
    costs,
    totalCost,
    profit,
    profitPerDelivered: div(profit, delivered),
    costPerConfirmed: div(costs.ads, confirmed),
    costPerDelivered: div(costs.ads, delivered),
    maxCostPerLead: leads > 0 && marginBeforeAds > 0 ? marginBeforeAds / leads : leads > 0 ? 0 : null,
  };
}

export interface DeliveryUnitInput {
  price: number;
  productCost: number;
  /** Delivery fee the customer pays on top of the price. */
  customerFee: number;
  /** What the carrier charges per delivered parcel. */
  carrierFee: number;
  returnFee: number;
  deliveryRate: number;
}

export interface DeliveryUnitResult {
  profitPerDelivered: number;
  lossPerReturned: number;
  /** Expected profit for each parcel shipped, at the given delivery rate. */
  profitPerShipped: number;
  /** Delivery rate (%) under which shipping loses money; null if it always loses. */
  breakEvenRate: number | null;
}

export function deliveryUnit(i: DeliveryUnitInput): DeliveryUnitResult {
  const profitPerDelivered = pos(i.price) + pos(i.customerFee) - pos(i.productCost) - pos(i.carrierFee);
  // A returned parcel comes back to stock, so only the return fee is lost.
  const lossPerReturned = pos(i.returnFee);
  const r = pct(i.deliveryRate);
  const profitPerShipped = r * profitPerDelivered - (1 - r) * lossPerReturned;
  const denom = profitPerDelivered + lossPerReturned;
  const breakEvenRate = profitPerDelivered <= 0 ? null : denom > 0 ? (lossPerReturned / denom) * 100 : 0;
  return { profitPerDelivered, lossPerReturned, profitPerShipped, breakEvenRate };
}

export interface PlanInput {
  fixedCosts: readonly number[];
  targetProfit: number;
  /** Profit per delivered order before fixed costs (from the other calculators). */
  profitPerDelivered: number;
  confirmRate: number;
  deliveryRate: number;
  costPerLead: number;
  workDays: number;
}

export interface PlanResult {
  fixedTotal: number;
  /** Delivered orders needed per month to cover fixed costs and reach the target. */
  deliveredPerMonth: number | null;
  deliveredPerDay: number | null;
  confirmedPerDay: number | null;
  leadsPerDay: number | null;
  adBudgetPerMonth: number | null;
  breakEvenDelivered: number | null;
}

export function planBusiness(i: PlanInput): PlanResult {
  const fixedTotal = i.fixedCosts.reduce((a, b) => a + pos(b), 0);
  const unit = pos(i.profitPerDelivered);
  const days = Math.max(1, Math.round(pos(i.workDays)) || 26);
  const need = unit > 0 ? Math.ceil((fixedTotal + pos(i.targetProfit)) / unit) : null;
  const perDay = need === null ? null : need / days;
  const confirmedPerDay = perDay === null ? null : div(perDay, pct(i.deliveryRate));
  const leadsPerDay = confirmedPerDay === null ? null : div(confirmedPerDay, pct(i.confirmRate));
  return {
    fixedTotal,
    deliveredPerMonth: need,
    deliveredPerDay: perDay,
    confirmedPerDay,
    leadsPerDay,
    adBudgetPerMonth: leadsPerDay === null ? null : leadsPerDay * days * pos(i.costPerLead),
    breakEvenDelivered: unit > 0 ? Math.ceil(fixedTotal / unit) : null,
  };
}

/** Share in %, or null when there is nothing to divide. */
export function rate(part: number, whole: number): number | null {
  return whole > 0 ? (part / whole) * 100 : null;
}
