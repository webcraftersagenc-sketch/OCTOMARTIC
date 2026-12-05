import type { Locale } from '@shared/statuses';

/**
 * Public pricing. TODO: set your real plan names and prices (DZD per month).
 * `orders: null` means unlimited; `price: null` means "contact us".
 */
export interface Plan {
  id: string;
  name: Record<Locale, string>;
  price: number | null;
  orders: number | null;
  popular?: boolean;
}

export const PLANS: readonly Plan[] = [
  { id: 'starter', name: { ar: 'البداية', fr: 'Débutant', en: 'Starter' }, price: 2900, orders: 1000 },
  { id: 'growth', name: { ar: 'النمو', fr: 'Croissance', en: 'Growth' }, price: 5900, orders: 3000, popular: true },
  { id: 'pro', name: { ar: 'المحترف', fr: 'Pro', en: 'Pro' }, price: 9900, orders: 8000 },
  { id: 'business', name: { ar: 'الشركات', fr: 'Entreprise', en: 'Business' }, price: null, orders: null },
];
