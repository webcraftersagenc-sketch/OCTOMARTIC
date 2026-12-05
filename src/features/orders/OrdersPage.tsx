import { useMemo, useState } from 'react';
import { Plus, Printer, Shuffle } from 'lucide-react';
import { useMutation, usePaginatedQuery, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { api } from '@convex/_generated/api';
import type { Doc, Id } from '@convex/_generated/dataModel';
import { TO_CONFIRM_STATUSES, type ConfirmationStatus } from '@shared/statuses';
import type { Column } from '@/components/data/columns';
import { DataTable } from '@/components/data/DataTable';
import { ErrorText } from '@/components/data/ErrorText';
import { ConfirmationBadge, ShippingBadge } from '@/components/data/StatusBadge';
import { WilayaSelect } from '@/components/data/WilayaSelect';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Input } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { useNow } from '@/hooks/useNow';
import { errorCode } from '@/lib/errors';
import { formatDateTime, formatDzd, wilayaLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import { NewOrderDialog } from './NewOrderDialog';
import { OrderPanel } from './OrderPanel';

type View = 'all' | 'queue' | 'mine';
const STATUS_FILTERS = ['new', 'pending', 'no_answer', 'postponed', 'confirmed', 'cancelled'] as const satisfies readonly ConfirmationStatus[];
type Row = Doc<'orders'> & { id: string };

export function OrdersPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>('all');
  const [status, setStatus] = useState<ConfirmationStatus | undefined>(undefined);
  const [wilayaCode, setWilayaCode] = useState<number | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useQuery(api.orders.queries.counts);
  const now = useNow();
  const queue = useQuery(api.orders.queries.queue, view === 'queue' ? { now } : 'skip');
  const paged = usePaginatedQuery(
    api.orders.queries.list,
    view === 'queue' ? 'skip' : { status, wilayaCode, mine: view === 'mine' || undefined, search: search.trim() || undefined },
    { initialNumItems: 25 },
  );
  const distribute = useMutation(api.orders.mutations.distribute);

  const openId = params.get('order') as Id<'orders'> | null;
  const openOrder = (id: Id<'orders'> | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set('order', id);
    else next.delete('order');
    setParams(next, { replace: true });
  };

  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const pagedResults = paged.results;
  const rows: Row[] = useMemo(() => (view === 'queue' ? (queue ?? []) : pagedResults).map((o) => ({ ...o, id: o._id })), [view, queue, pagedResults]);

  const columns: Column<Row>[] = [
    { key: 'num', header: '#', cell: (o) => <span className="font-mono text-xs">{o.externalName}</span> },
    {
      key: 'name',
      header: t('orders.fullName'),
      cell: (o) => (
        <span className="inline-flex items-center gap-1.5 font-medium">
          {o.customer.name}
          {o.flags?.includes('blocked') ? <span className="rounded bg-destructive/15 px-1.5 text-[10px] font-semibold text-destructive">{t('ordersX.flagBlocked')}</span> : null}
          {o.flags?.includes('duplicate') ? <span className="rounded bg-orange-100 px-1.5 text-[10px] font-semibold text-orange-800">{t('ordersX.flagDuplicate')}</span> : null}
        </span>
      ),
    },
    {
      key: 'phone',
      header: t('orders.phone'),
      cell: (o) => (
        <span dir="ltr" className={cn('font-mono text-xs', !o.customer.phoneValid && 'text-destructive')}>
          {o.customer.phoneRaw}
        </span>
      ),
    },
    { key: 'status', header: t('common.status'), cell: (o) => <ConfirmationBadge status={o.confirmationStatus} /> },
    { key: 'ship', header: t('orders.carrier'), cell: (o) => <ShippingBadge status={o.shippingStatus} /> },
    { key: 'wilaya', header: t('orders.wilaya'), cell: (o) => wilayaLabel(o.wilayaCode, lang) },
    { key: 'type', header: t('orders.deliveryType'), cell: (o) => t(`statuses.delivery.${o.deliveryType}`) },
    {
      key: 'product',
      header: t('orders.product'),
      cell: (o) => (
        <span className="line-clamp-1 max-w-48">
          {o.items.map((it) => `${it.title} ×${it.quantity}`).join('، ')}
        </span>
      ),
    },
    { key: 'total', header: t('orders.total'), cell: (o) => <b className="tabular-nums">{formatDzd(o.total, lang)}</b> },
    { key: 'attempts', header: t('ordersX.attempts'), cell: (o) => o.callAttempts },
    { key: 'src', header: t('ordersX.source'), cell: (o) => t(`statuses.source.${o.source}`) },
    { key: 'created', header: t('ordersX.created'), cell: (o) => <span className="text-xs text-muted-foreground">{formatDateTime(o._creationTime, lang)}</span> },
  ];

  const views: { key: View; label: string }[] = [
    { key: 'all', label: t('ordersX.all') },
    { key: 'queue', label: t('ordersX.queue') },
    { key: 'mine', label: t('ordersX.mine') },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="tablist" className="flex rounded-lg border-2 border-primary/40 p-0.5">
          {views.map((v) => (
            <button
              key={v.key}
              role="tab"
              type="button"
              aria-selected={view === v.key}
              onClick={() => setView(v.key)}
              className={cn('rounded-md px-4 py-1.5 text-sm font-medium', view === v.key ? 'bg-primary text-primary-foreground' : 'hover:bg-primary/5')}
            >
              {v.label}
            </button>
          ))}
        </div>
        <Input type="search" placeholder={t('ordersX.searchPlaceholder')} value={search} onChange={(e) => setSearch(e.target.value)} className="h-9 w-52" disabled={view === 'queue'} />
        <WilayaSelect value={wilayaCode} onChange={setWilayaCode} includeAll allLabel={t('ordersX.all')} className="h-9 w-44" disabled={view !== 'all'} />
        <div className="ms-auto flex gap-2">
          {isManager ? (
            <Button
              variant="outline"
              onClick={async () => {
                setError(null);
                try {
                  const res = await distribute({});
                  setNotice(t('ordersX.distributed', { count: res.assigned }));
                } catch (e) {
                  setError(errorCode(e));
                }
              }}
            >
              <Shuffle /> {t('ordersX.distribute')}
            </Button>
          ) : null}
          {isManager ? (
            <Link to="/app/labels" className={buttonVariants({ variant: 'outline' })}>
              <Printer /> {t('labels.printLabels')}
            </Link>
          ) : null}
          <Button onClick={() => setCreating(true)}>
            <Plus /> {t('ordersX.newOrder')}
          </Button>
        </div>
      </div>

      {view !== 'queue' ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <StatusChip active={status === undefined} onClick={() => setStatus(undefined)} label={t('ordersX.all')} />
          {(isManager ? STATUS_FILTERS : TO_CONFIRM_STATUSES).map((s) => (
            <StatusChip key={s} active={status === s} onClick={() => setStatus(s)} label={t(`statuses.confirmation.${s}`)} count={counts?.[s]} />
          ))}
        </div>
      ) : null}
      {notice ? <p className="mb-3 rounded-md bg-success/10 px-3 py-2 text-sm text-success">{notice}</p> : null}
      <div className="mb-3">
        <ErrorText code={error} />
      </div>

      <DataTable columns={columns} rows={rows} empty={view === 'queue' ? t('ordersX.queueEmpty') : t('orders.empty')} onRowClick={(o) => openOrder(o._id)} />
      {view !== 'queue' && paged.status === 'CanLoadMore' ? (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => paged.loadMore(25)}>
            {t('ordersX.loadMore')}
          </Button>
        </div>
      ) : null}

      <OrderPanel orderId={openId} onClose={() => openOrder(null)} />
      <NewOrderDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          openOrder(id);
        }}
      />
    </>
  );
}

function StatusChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count?: number }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm', active ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent')}
    >
      {label}
      {count !== undefined ? <span className={cn('rounded-full px-1.5 text-xs', active ? 'bg-white/25' : 'bg-muted')}>{count}</span> : null}
    </button>
  );
}
