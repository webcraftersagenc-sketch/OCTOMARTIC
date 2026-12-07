import { useState } from 'react';
import { Check, ExternalLink, X } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { FunctionReturnType } from 'convex/server';
import { EmptyState } from '@/components/data/EmptyState';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { errorCode } from '@/lib/errors';
import { formatDateTime, formatDzd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatUsdt, planLabel, STATUS_CLASS } from '@/features/settings/billingFormat';

const STATUSES = ['pending', 'approved', 'rejected'] as const;

/** Platform admins check incoming manual payments and activate merchant plans. */
export function PaymentsPanel() {
  const { t } = useTranslation();
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('pending');
  return (
    <>
      <FilterChips options={STATUSES.map((k) => ({ key: k, label: t(`billing.status.${k}`) }))} value={status} onChange={setStatus} />
      <PaymentList status={status} />
    </>
  );
}

export function FilterChips<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  return (
    <div className="mx-auto mb-4 flex max-w-4xl flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
            value === o.key ? 'border-primary bg-primary/10 font-semibold text-primary' : 'bg-background hover:bg-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function PaymentList({ status }: { status: (typeof STATUSES)[number] }) {
  const { t } = useTranslation();
  const rows = useQuery(api.billing.adminListPayments, { status });
  if (rows === undefined) return <PageLoader />;
  if (rows.length === 0) return <EmptyState title={t('billing.noPayments')} />;
  return (
    <div className="mx-auto grid max-w-4xl gap-3">
      {rows.map((p) => (
        <PaymentCard key={p._id} p={p} />
      ))}
    </div>
  );
}

type Row = FunctionReturnType<typeof api.billing.adminListPayments>[number];

function PaymentCard({ p }: { p: Row }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const review = useMutation(api.billing.reviewPayment);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const act = async (approve: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await review({ paymentId: p._id, approve, note: note || undefined });
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardBody className="grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold">
              {p.merchantName} <span className="text-xs text-muted-foreground" dir="ltr">({p.merchantSlug})</span>
            </p>
            <p className="text-xs text-muted-foreground" dir="ltr">
              {p.submitterEmail} · {formatDateTime(p._creationTime, lang)}
            </p>
          </div>
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_CLASS[p.status])}>{t(`billing.status.${p.status}`)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">{t('billing.step1')}</dt>
            <dd>
              {planLabel(p.planId, lang)} · {t('billing.months', { count: p.months })}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('billing.step3')}</dt>
            <dd>{t(`billing.methods.${p.method}`)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('billing.total')}</dt>
            <dd dir="ltr" className="font-semibold">
              {p.amountUsdt !== null ? `${formatUsdt(p.amountUsdt)} ≈ ` : ''}
              {formatDzd(p.amountDzd, lang)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('billing.reference')}</dt>
            <dd dir="ltr" className="font-mono">
              {p.reference}
            </dd>
          </div>
        </dl>
        {p.receiptUrl ? (
          <a href={p.receiptUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            {t('billing.viewReceipt')} <ExternalLink className="size-4" />
          </a>
        ) : null}
        {p.note ? <p className="text-sm text-muted-foreground">{p.note}</p> : null}
        {p.status === 'pending' ? (
          <div className="flex flex-wrap gap-2">
            <Input className="min-w-48 flex-1" placeholder={t('billing.notePlaceholder')} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
            <Button variant="success" disabled={busy} onClick={() => act(true)}>
              {t('billing.approve')} <Check />
            </Button>
            <Button variant="destructive" disabled={busy} onClick={() => act(false)}>
              {t('billing.reject')} <X />
            </Button>
          </div>
        ) : null}
        <ErrorText code={error} />
      </CardBody>
    </Card>
  );
}
