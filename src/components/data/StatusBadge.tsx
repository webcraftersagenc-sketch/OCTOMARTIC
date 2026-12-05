import { useTranslation } from 'react-i18next';
import type { ConfirmationStatus, ShippingStatus } from '@shared/statuses';
import { cn } from '@/lib/utils';

const CONF: Record<ConfirmationStatus, string> = {
  new: 'bg-sky-100 text-sky-800',
  pending: 'bg-amber-100 text-amber-800',
  confirmed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-rose-100 text-rose-800',
  no_answer: 'bg-orange-100 text-orange-800',
  postponed: 'bg-violet-100 text-violet-800',
};
const SHIP: Record<ShippingStatus, string> = {
  not_shipped: 'bg-slate-100 text-slate-700',
  shipped: 'bg-sky-100 text-sky-800',
  in_transit: 'bg-indigo-100 text-indigo-800',
  out_for_delivery: 'bg-amber-100 text-amber-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  returned: 'bg-rose-100 text-rose-800',
  failed: 'bg-red-100 text-red-800',
};

export function ConfirmationBadge({ status }: { status: ConfirmationStatus }) {
  const { t } = useTranslation();
  return <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', CONF[status])}>{t(`statuses.confirmation.${status}`)}</span>;
}

export function ShippingBadge({ status }: { status: ShippingStatus }) {
  const { t } = useTranslation();
  return <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', SHIP[status])}>{t(`statuses.shipping.${status}`)}</span>;
}
