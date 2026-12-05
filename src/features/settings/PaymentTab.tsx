import { useState, type ReactNode } from 'react';
import { Bitcoin, Check, Copy, Landmark, Send, Smartphone, type LucideIcon } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import {
  BILLING_MONTHS,
  isMethodConfigured,
  MONTH_DISCOUNT,
  PAYEE,
  PAYMENT_METHODS,
  planById,
  PLANS,
  quoteDzd,
  quoteUsdt,
  type BillingMonths,
  type PaymentMethod,
} from '@shared/billing';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { isLocale } from '@/i18n';
import { errorCode } from '@/lib/errors';
import { formatDateTime, formatDzd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatUsdt, planLabel, STATUS_CLASS } from './billingFormat';

const METHOD_ICON: Record<PaymentMethod, LucideIcon> = { baridimob: Smartphone, ccp: Landmark, binance: Bitcoin };
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

function Choice({ selected, disabled, onClick, children }: { selected: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-start gap-1 rounded-xl border-2 p-4 text-start transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40',
      )}
    >
      {children}
    </button>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p dir="ltr" className="truncate font-mono text-base font-semibold tracking-wide">
          {value}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? t('billing.copied') : t('billing.copy')}
      </Button>
    </div>
  );
}

function PayeeDetails({ method }: { method: PaymentMethod }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted-foreground">{t(`billing.methodHint.${method}`)}</p>
      {PAYEE.name ? <CopyRow label={t('billing.payee')} value={PAYEE.name} /> : null}
      {method === 'baridimob' ? <CopyRow label={t('billing.rip')} value={PAYEE.baridimobRip} /> : null}
      {method === 'ccp' ? <CopyRow label={t('billing.ccpAccount')} value={PAYEE.ccpAccount} /> : null}
      {method === 'ccp' && PAYEE.ccpKey ? <CopyRow label={t('billing.ccpKey')} value={PAYEE.ccpKey} /> : null}
      {method === 'binance' ? <CopyRow label={t('billing.payId')} value={PAYEE.binancePayId} /> : null}
    </div>
  );
}

async function uploadReceipt(url: string, file: File): Promise<Id<'_storage'>> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  if (!res.ok) throw new Error('upload_failed');
  const { storageId } = (await res.json()) as { storageId: Id<'_storage'> };
  return storageId;
}

export function PaymentTab({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation();
  if (!canManage) return <p className="text-center text-muted-foreground">{t('billing.managersOnly')}</p>;
  return <PaymentForm />;
}

function PaymentForm() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const data = useQuery(api.billing.myPayments);
  const submit = useMutation(api.billing.submitPayment);
  const getUploadUrl = useMutation(api.billing.generateReceiptUploadUrl);

  const [planId, setPlanId] = useState<string>(PLANS.find((p) => p.popular)?.id ?? 'starter');
  const [months, setMonths] = useState<BillingMonths>(1);
  const [method, setMethod] = useState<PaymentMethod>(PAYMENT_METHODS.find(isMethodConfigured) ?? 'baridimob');
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (data === undefined) return <PageLoader />;

  const plan = planById(planId);
  const totalDzd = plan ? quoteDzd(plan, months) : null;
  const totalUsdt = totalDzd !== null && method === 'binance' ? quoteUsdt(totalDzd) : null;
  const dateOnly = (ts: number) => new Date(ts).toLocaleDateString(lang);

  return (
    <div className="mx-auto grid max-w-5xl gap-4">
      <Card>
        <CardBody className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">{t('billing.currentPlan')}</span>
          <span className="font-semibold text-primary">
            {data.plan === 'paid' && data.planId && data.planEndsAt
              ? t('billing.paidUntil', { plan: planLabel(data.planId, lang), date: dateOnly(data.planEndsAt) })
              : t('billing.trial', { date: dateOnly(data.trialEndsAt) })}
          </span>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-primary">1. {t('billing.step1')}</CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => (
            <Choice key={p.id} selected={planId === p.id} disabled={p.price === null} onClick={() => setPlanId(p.id)}>
              <span className="font-semibold">{p.name[isLocale(lang) ? lang : 'ar']}</span>
              {p.price === null ? (
                <span className="text-sm text-muted-foreground">{t('billing.contactUs')}</span>
              ) : (
                <>
                  <span className="text-xl font-bold">
                    {p.price.toLocaleString(lang)} <span className="text-xs font-normal text-muted-foreground">{t('billing.perMonth')}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">{t('billing.orders', { count: p.orders ?? 0 })}</span>
                </>
              )}
            </Choice>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-primary">2. {t('billing.step2')}</CardHeader>
        <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {BILLING_MONTHS.map((m) => (
            <Choice key={m} selected={months === m} onClick={() => setMonths(m)}>
              <span className="font-semibold">{t('billing.months', { count: m })}</span>
              {MONTH_DISCOUNT[m] > 0 ? (
                <span className="rounded bg-success/15 px-1.5 text-xs font-semibold text-success">{t('billing.discount', { pct: MONTH_DISCOUNT[m] * 100 })}</span>
              ) : null}
            </Choice>
          ))}
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-primary">3. {t('billing.step3')}</CardHeader>
        <CardBody className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {PAYMENT_METHODS.map((m) => {
              const Icon = METHOD_ICON[m];
              const ok = isMethodConfigured(m);
              return (
                <Choice key={m} selected={method === m} disabled={!ok} onClick={() => setMethod(m)}>
                  <Icon className="size-6 text-primary" />
                  <span className="font-semibold">{t(`billing.methods.${m}`)}</span>
                  {ok ? null : <span className="text-xs text-muted-foreground">{t('billing.unavailable')}</span>}
                </Choice>
              );
            })}
          </div>
          {isMethodConfigured(method) ? <PayeeDetails method={method} /> : null}
          {totalDzd !== null ? (
            <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-primary px-4 py-3 text-primary-foreground">
              <span>{t('billing.total')}</span>
              <span dir="ltr" className="text-2xl font-bold">
                {totalUsdt !== null ? formatUsdt(totalUsdt) : formatDzd(totalDzd, lang)}
                {totalUsdt !== null ? <span className="ms-2 text-sm font-normal opacity-80">≈ {formatDzd(totalDzd, lang)}</span> : null}
              </span>
            </div>
          ) : null}
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-primary">4. {t('billing.step4')}</CardHeader>
        <CardBody>
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              setSent(false);
              if (file && file.size > MAX_RECEIPT_BYTES) {
                setError('receipt_too_large');
                return;
              }
              setBusy(true);
              try {
                const receiptId = file ? await uploadReceipt(await getUploadUrl(), file) : undefined;
                await submit({ planId, months, method, reference, receiptId });
                setReference('');
                setFile(null);
                setSent(true);
              } catch (err) {
                setError(errorCode(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('billing.reference')} hint={t(`billing.referenceHint.${method}`)}>
                {(id) => (
                  <Input id={id} dir="ltr" required minLength={4} maxLength={64} autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} />
                )}
              </Field>
              <Field label={t('billing.receipt')}>
                {(id) => (
                  <Input
                    key={sent ? 'reset' : 'file'}
                    id={id}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="file:me-3 file:rounded file:border-0 file:bg-primary/10 file:px-2 file:text-primary"
                  />
                )}
              </Field>
            </div>
            <ErrorText code={error} />
            {sent ? <p className="rounded-md bg-success/10 px-3 py-2 text-sm text-success">{t('billing.submitted')}</p> : null}
            <Button type="submit" size="lg" disabled={busy || totalDzd === null || !isMethodConfigured(method)} className="justify-self-end">
              {t('billing.submit')} <Send />
            </Button>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-primary">{t('billing.history')}</CardHeader>
        <CardBody>
          {data.payments.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('billing.noHistory')}</p>
          ) : (
            <ul className="divide-y">
              {data.payments.map((p) => (
                <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-medium">
                      {planLabel(p.planId, lang)} · {t('billing.months', { count: p.months })} · {t(`billing.methods.${p.method}`)}
                    </p>
                    <p className="text-xs text-muted-foreground" dir="auto">
                      {formatDateTime(p._creationTime, lang)} · <span dir="ltr">#{p.reference}</span>
                      {p.note ? ` · ${p.note}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span dir="ltr" className="font-semibold">
                      {p.amountUsdt !== null ? formatUsdt(p.amountUsdt) : formatDzd(p.amountDzd, lang)}
                    </span>
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_CLASS[p.status])}>{t(`billing.status.${p.status}`)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
