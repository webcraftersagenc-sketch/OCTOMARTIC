import { useState } from 'react';
import { Ban, CalendarPlus, Check, CirclePlay, PackagePlus, Search, Sparkles, Trash2, XCircle } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import type { FunctionReturnType } from 'convex/server';
import { PLANS } from '@shared/billing';
import { EmptyState } from '@/components/data/EmptyState';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useTab } from '@/hooks/useTab';
import { errorCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { planLabel } from '@/features/settings/billingFormat';
import { FilterChips, PaymentsPanel } from './PaymentsAdminPage';

const TABS = ['stores', 'payments'] as const;
const FILTERS = ['all', 'pending', 'active', 'suspended', 'noStore'] as const;
type Filter = (typeof FILTERS)[number];

const STORE_STATUS_CLASS = {
  pending: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  active: 'bg-success/15 text-success',
  suspended: 'bg-destructive/15 text-destructive',
} as const;

/** Platform admin panel: approve new accounts, manage plans and quotas, review payments. */
export function AdminPage() {
  const { t } = useTranslation();
  const isAdmin = useQuery(api.billing.isPlatformAdmin);
  const [tab, setTab] = useTab(TABS);
  if (isAdmin === undefined) return <PageLoader />;
  if (!isAdmin) return <ErrorText code="FORBIDDEN" />;
  return (
    <>
      <h1 className="mb-4 text-center text-xl font-bold text-primary">{t('admin.title')}</h1>
      <Overview />
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`admin.tabs.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'stores' ? <StoresPanel /> : <PaymentsPanel />}
    </>
  );
}

function Overview() {
  const { t } = useTranslation();
  const o = useQuery(api.admin.overview);
  if (!o) return null;
  const fmt = (n: number) => (n >= o.countLimit ? `${o.countLimit}+` : String(n));
  const tiles = [
    { label: t('admin.stats.pendingStores'), value: fmt(o.pendingStores), alert: o.pendingStores > 0 },
    { label: t('admin.stats.pendingPayments'), value: fmt(o.pendingPayments), alert: o.pendingPayments > 0 },
    { label: t('admin.stats.stores'), value: fmt(o.stores), alert: false },
    { label: t('admin.stats.paidStores'), value: fmt(o.paidStores), alert: false },
  ];
  return (
    <div className="mx-auto mb-5 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
      {tiles.map((tile) => (
        <Card key={tile.label} className={cn(tile.alert && 'border-amber-500/60')}>
          <CardBody className="p-4">
            <p className="text-xs text-muted-foreground">{tile.label}</p>
            <p className={cn('mt-1 text-2xl font-bold tabular-nums', tile.alert && 'text-amber-600 dark:text-amber-400')}>{tile.value}</p>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

function StoresPanel() {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const rows = useQuery(api.admin.listStores, filter === 'noStore' ? 'skip' : { filter, search: search.trim() || undefined });
  return (
    <>
      <div className="mx-auto mb-3 max-w-4xl">
        <div className="relative">
          <Search className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-muted-foreground" />
          <Input className="ps-9" placeholder={t('admin.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      <FilterChips options={FILTERS.map((k) => ({ key: k, label: t(`admin.filters.${k}`) }))} value={filter} onChange={setFilter} />
      {filter === 'noStore' ? (
        <AccountsWithoutStore search={search.trim().toLowerCase()} />
      ) : rows === undefined ? (
        <PageLoader />
      ) : rows.length === 0 ? (
        <EmptyState title={t('admin.noStores')} />
      ) : (
        <div className="mx-auto grid max-w-4xl gap-3">
          {rows.map((s) => (
            <StoreCard key={s._id} s={s} />
          ))}
        </div>
      )}
    </>
  );
}

/** Signed up but never created a store: they can't use the app until they finish onboarding. */
function AccountsWithoutStore({ search }: { search: string }) {
  const { t, i18n } = useTranslation();
  const rows = useQuery(api.admin.listAccountsWithoutStore);
  const remove = useMutation(api.admin.deleteAccount);
  const [error, setError] = useState<string | null>(null);
  if (rows === undefined) return <PageLoader />;
  const shown = search ? rows.filter((r) => [r.email, r.name, r.phone].some((f) => f.toLowerCase().includes(search))) : rows;
  if (shown.length === 0) return <EmptyState title={t('admin.noStores')} />;
  return (
    <div className="mx-auto grid max-w-4xl gap-3">
      <p className="text-sm text-muted-foreground">{t('admin.noStoreHint')}</p>
      <ErrorText code={error} />
      {shown.map((a) => (
        <Card key={a._id}>
          <CardBody className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold" dir="ltr">
                {a.email || '—'}
              </p>
              <p className="text-xs text-muted-foreground">
                {[a.name, a.phone].filter(Boolean).join(' · ')}
                {a.name || a.phone ? ' · ' : ''}
                {t('admin.joined', { date: formatDateTime(a._creationTime, i18n.language) })}
              </p>
            </div>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                if (!window.confirm(t('admin.confirmDeleteAccount', { email: a.email }))) return;
                setError(null);
                remove({ userId: a._id }).catch((e: unknown) => setError(errorCode(e)));
              }}
            >
              {t('admin.deleteAccount')} <Trash2 />
            </Button>
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

type Store = FunctionReturnType<typeof api.admin.listStores>[number];
type Action = 'plan' | 'trial' | 'quota' | null;

function StoreCard({ s }: { s: Store }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const setStatus = useMutation(api.admin.setStoreStatus);
  const cancelPlan = useMutation(api.admin.cancelPlan);
  const deleteStore = useMutation(api.admin.deleteStore);
  const [open, setOpen] = useState<Action>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setOpen(null);
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  };

  const id = s._id;
  const planText =
    s.plan === 'paid' && s.planId
      ? t('admin.paidUntil', { plan: planLabel(s.planId, lang), date: s.planEndsAt ? formatDateTime(s.planEndsAt, lang) : '—' })
      : t('admin.trialUntil', { date: formatDateTime(s.trialEndsAt, lang) });

  return (
    <Card>
      <CardBody className="grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">
              {s.name} <span className="text-xs text-muted-foreground" dir="ltr">({s.slug})</span>
            </p>
            <p className="text-sm" dir="ltr">
              {s.ownerEmail || '—'}
            </p>
            <p className="text-xs text-muted-foreground">
              {[s.ownerName, s.ownerPhone].filter(Boolean).join(' · ')}
              {s.ownerName || s.ownerPhone ? ' · ' : ''}
              {t('admin.joined', { date: formatDateTime(s._creationTime, lang) })}
            </p>
          </div>
          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', STORE_STATUS_CLASS[s.status])}>{t(`admin.status.${s.status}`)}</span>
        </div>

        <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">{t('admin.plan')}</dt>
            <dd>{planText}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">{t('admin.orders')}</dt>
            <dd className="tabular-nums" dir="ltr">
              {s.ordersUsed.toLocaleString(lang)} / {s.orderQuota >= 1_000_000_000 ? '∞' : s.orderQuota.toLocaleString(lang)}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-2">
          {s.status === 'pending' ? (
            <Button variant="success" size="sm" disabled={busy} onClick={() => run(() => setStatus({ merchantId: id, status: 'active' }))}>
              {t('admin.approve')} <Check />
            </Button>
          ) : null}
          {s.status === 'suspended' ? (
            <Button variant="success" size="sm" disabled={busy} onClick={() => run(() => setStatus({ merchantId: id, status: 'active' }))}>
              {t('admin.reactivate')} <CirclePlay />
            </Button>
          ) : null}
          <Button size="sm" variant={open === 'plan' ? 'default' : 'outline'} onClick={() => setOpen(open === 'plan' ? null : 'plan')}>
            {t('admin.activatePlan')} <Sparkles />
          </Button>
          <Button size="sm" variant={open === 'trial' ? 'default' : 'outline'} onClick={() => setOpen(open === 'trial' ? null : 'trial')}>
            {t('admin.extendTrial')} <CalendarPlus />
          </Button>
          <Button size="sm" variant={open === 'quota' ? 'default' : 'outline'} onClick={() => setOpen(open === 'quota' ? null : 'quota')}>
            {t('admin.adjustQuota')} <PackagePlus />
          </Button>
          {s.plan === 'paid' ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('admin.confirmCancelPlan', { store: s.slug }))) void run(() => cancelPlan({ merchantId: id }));
              }}
            >
              {t('admin.cancelPlan')} <XCircle />
            </Button>
          ) : null}
          {s.status !== 'suspended' ? (
            <Button
              size="sm"
              variant="destructive"
              className="ms-auto"
              disabled={busy}
              onClick={() => {
                if (window.confirm(t('admin.confirmSuspend', { store: s.slug }))) void run(() => setStatus({ merchantId: id, status: 'suspended' }));
              }}
            >
              {s.status === 'pending' ? t('admin.reject') : t('admin.suspend')} <Ban />
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            className={cn('text-destructive hover:bg-destructive/10', s.status === 'suspended' && 'ms-auto')}
            disabled={busy}
            onClick={() => {
              const typed = window.prompt(t('admin.confirmDeleteStore', { store: s.slug }));
              if (typed === null) return;
              void run(() => deleteStore({ merchantId: id, confirmSlug: typed }));
            }}
          >
            {t('admin.deleteStore')} <Trash2 />
          </Button>
        </div>

        {open === 'plan' ? <PlanForm merchantId={id} busy={busy} run={run} /> : null}
        {open === 'trial' ? <NumberForm kind="trial" merchantId={id} busy={busy} run={run} /> : null}
        {open === 'quota' ? <NumberForm kind="quota" merchantId={id} busy={busy} run={run} /> : null}
        <ErrorText code={error} />
      </CardBody>
    </Card>
  );
}

type Run = (fn: () => Promise<unknown>) => Promise<void>;

function PlanForm({ merchantId, busy, run }: { merchantId: Id<'merchants'>; busy: boolean; run: Run }) {
  const { t, i18n } = useTranslation();
  const activate = useMutation(api.admin.activatePlan);
  const [planId, setPlanId] = useState<string>(PLANS.find((p) => p.popular)?.id ?? PLANS[0]?.id ?? '');
  const [months, setMonths] = useState('1');
  const n = Number(months);
  const valid = Number.isInteger(n) && n >= 1 && n <= 36;
  return (
    <form
      className="flex flex-wrap items-end gap-2 rounded-lg bg-muted/60 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) void run(() => activate({ merchantId, planId, months: n }));
      }}
    >
      <label className="grid min-w-40 flex-1 gap-1 text-xs text-muted-foreground">
        {t('admin.plan')}
        <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
          {PLANS.map((p) => (
            <option key={p.id} value={p.id}>
              {planLabel(p.id, i18n.language)}
              {p.orders === null ? ' · ∞' : ` · ${p.orders.toLocaleString(i18n.language)}`}
            </option>
          ))}
        </Select>
      </label>
      <label className="grid w-28 gap-1 text-xs text-muted-foreground">
        {t('admin.monthsLabel')}
        <Input type="number" min={1} max={36} value={months} onChange={(e) => setMonths(e.target.value)} dir="ltr" />
      </label>
      <Button type="submit" variant="success" disabled={busy || !valid}>
        {t('admin.activate')} <Check />
      </Button>
      <p className="w-full text-xs text-muted-foreground">{t('admin.activateHint')}</p>
    </form>
  );
}

function NumberForm({ kind, merchantId, busy, run }: { kind: 'trial' | 'quota'; merchantId: Id<'merchants'>; busy: boolean; run: Run }) {
  const { t } = useTranslation();
  const extendTrial = useMutation(api.admin.extendTrial);
  const adjustQuota = useMutation(api.admin.adjustQuota);
  const [value, setValue] = useState(kind === 'trial' ? '7' : '1000');
  const n = Number(value);
  const valid = kind === 'trial' ? Number.isInteger(n) && n >= 1 && n <= 365 : Number.isInteger(n) && n !== 0 && Math.abs(n) <= 1_000_000;
  return (
    <form
      className="flex flex-wrap items-end gap-2 rounded-lg bg-muted/60 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        void run(() => (kind === 'trial' ? extendTrial({ merchantId, days: n }) : adjustQuota({ merchantId, orders: n })));
      }}
    >
      <label className="grid w-40 gap-1 text-xs text-muted-foreground">
        {kind === 'trial' ? t('admin.daysLabel') : t('admin.ordersLabel')}
        <Input type="number" value={value} onChange={(e) => setValue(e.target.value)} dir="ltr" />
      </label>
      <Button type="submit" variant="success" disabled={busy || !valid}>
        {t('admin.save')} <Check />
      </Button>
      {kind === 'quota' ? <p className="w-full text-xs text-muted-foreground">{t('admin.quotaHint')}</p> : null}
    </form>
  );
}
