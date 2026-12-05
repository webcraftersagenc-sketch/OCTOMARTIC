/**
 * Subscription plans and the manual payment methods merchants can use.
 * Shared by the dashboard (display) and Convex (amounts are always recomputed server-side).
 */
import type { Locale } from './statuses';

export interface Plan {
  id: 'starter' | 'growth' | 'pro' | 'business';
  name: Record<Locale, string>;
  /** DZD per month; null means "contact us". */
  price: number | null;
  /** Orders per month; null means unlimited. */
  orders: number | null;
  popular?: boolean;
}

/** TODO: set your real plan names and prices. */
export const PLANS: readonly Plan[] = [
  { id: 'starter', name: { ar: 'البداية', fr: 'Débutant', en: 'Starter' }, price: 2900, orders: 1000 },
  { id: 'growth', name: { ar: 'النمو', fr: 'Croissance', en: 'Growth' }, price: 5900, orders: 3000, popular: true },
  { id: 'pro', name: { ar: 'المحترف', fr: 'Pro', en: 'Pro' }, price: 9900, orders: 8000 },
  { id: 'business', name: { ar: 'الشركات', fr: 'Entreprise', en: 'Business' }, price: null, orders: null },
];

export const BILLING_MONTHS = [1, 3, 6, 12] as const;
export type BillingMonths = (typeof BILLING_MONTHS)[number];

/** Discount applied to the total for longer prepaid periods. */
export const MONTH_DISCOUNT: Record<BillingMonths, number> = { 1: 0, 3: 0.05, 6: 0.1, 12: 0.15 };

export const PAYMENT_METHODS = ['baridimob', 'ccp', 'binance'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * TODO: the account that receives payments. A method with empty details is shown
 * as "not available yet" and cannot be submitted.
 */
export const PAYEE = {
  /** Account holder name, as written on the CCP account. */
  name: '',
  /** BaridiMob RIP (20 digits, starts with 00799999). */
  baridimobRip: '00799999004016447875',
  /** CCP account number (with its key, as given by the owner). */
  ccpAccount: '004016447875',
  /** Optional: shown separately when set. */
  ccpKey: '',
  /** Binance Pay ID (numbers, shown in the Binance app under Pay → Receive). */
  binancePayId: '568783612',
  /** DZD per 1 USDT used to quote Binance payments. TODO: confirm the rate you accept. */
  dzdPerUsdt: 250,
} as const;

export function isMethodConfigured(method: PaymentMethod): boolean {
  if (method === 'baridimob') return PAYEE.baridimobRip.length > 0;
  if (method === 'ccp') return PAYEE.ccpAccount.length > 0;
  return PAYEE.binancePayId.length > 0 && PAYEE.dzdPerUsdt > 0;
}

export function planById(id: string): Plan | undefined {
  return PLANS.find((p) => p.id === id);
}

export function isBillingMonths(n: number): n is BillingMonths {
  return (BILLING_MONTHS as readonly number[]).includes(n);
}

/** Total to pay in DZD for a plan and duration, rounded to the dinar. Null for "contact us" plans. */
export function quoteDzd(plan: Plan, months: BillingMonths): number | null {
  if (plan.price === null) return null;
  return Math.round(plan.price * months * (1 - MONTH_DISCOUNT[months]));
}

/** USDT amount for Binance Pay, rounded up to the cent. */
export function quoteUsdt(dzd: number): number | null {
  if (PAYEE.dzdPerUsdt <= 0) return null;
  return Math.ceil((dzd / PAYEE.dzdPerUsdt) * 100) / 100;
}
