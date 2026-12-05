import { planById } from '@shared/billing';
import { isLocale } from '@/i18n';

export const STATUS_CLASS = {
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  approved: 'bg-success/15 text-success',
  rejected: 'bg-destructive/15 text-destructive',
} as const;

export function planLabel(planId: string, lang: string): string {
  const plan = planById(planId);
  return plan ? plan.name[isLocale(lang) ? lang : 'ar'] : planId;
}

export function formatUsdt(n: number): string {
  return `${n.toFixed(2)} USDT`;
}
