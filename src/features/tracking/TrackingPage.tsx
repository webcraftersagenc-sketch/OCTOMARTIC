import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useMutation, usePaginatedQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '@convex/_generated/api';
import { SHIPPING_STATUSES, type ShippingStatus } from '@shared/statuses';
import type { Column } from '@/components/data/columns';
import { DataTable } from '@/components/data/DataTable';
import { ShippingBadge } from '@/components/data/StatusBadge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { carrierName, errorLabel, formatDateTime, formatDzd, wilayaLabel } from '@/lib/format';

export function TrackingPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [status, setStatus] = useState<ShippingStatus | undefined>(undefined);
  const paged = usePaginatedQuery(api.tracking.list, { status }, { initialNumItems: 25 });
  const refresh = useMutation(api.tracking.refresh);
  const results = paged.results;
  const rows = useMemo(() => results.map((r) => ({ ...r, id: r.shipment._id })), [results]);
  type Row = (typeof rows)[number];

  const columns: Column<Row>[] = [
    { key: 'carrier', header: t('orders.carrier'), cell: (r) => <span dir="ltr">{carrierName(r.shipment.carrier)}</span> },
    { key: 'tn', header: t('tracking.trackingNumber'), cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.shipment.trackingId}</span> },
    { key: 'status', header: t('common.status'), cell: (r) => <ShippingBadge status={r.shipment.status} /> },
    { key: 'raw', header: t('trackingX.raw'), cell: (r) => <span className="text-xs text-muted-foreground">{r.shipment.rawStatus ?? '—'}</span> },
    {
      key: 'order',
      header: t('trackingX.order'),
      cell: (r) =>
        r.order ? (
          <Link to={`/app/orders?order=${r.order._id}`} className="font-mono text-xs text-primary underline" onClick={(e) => e.stopPropagation()}>
            {r.order.externalName}
          </Link>
        ) : (
          '—'
        ),
    },
    { key: 'name', header: t('common.name'), cell: (r) => r.order?.customer.name ?? '—' },
    { key: 'phone', header: t('orders.phone'), cell: (r) => <span dir="ltr" className="font-mono text-xs">{r.order?.customer.phoneRaw ?? '—'}</span> },
    { key: 'wilaya', header: t('orders.wilaya'), cell: (r) => (r.order ? wilayaLabel(r.order.wilayaCode, lang) : '—') },
    { key: 'total', header: t('orders.total'), cell: (r) => (r.order ? formatDzd(r.order.total, lang) : '—') },
    {
      key: 'checked',
      header: t('call.lastCheck'),
      cell: (r) => (
        <span className="text-xs text-muted-foreground">
          {r.shipment.lastCheckedAt ? formatDateTime(r.shipment.lastCheckedAt, lang) : '—'}
          {r.shipment.lastError ? <span className="block text-destructive" title={errorLabel(r.shipment.lastError)}>{t('trackingX.lastError')}</span> : null}
        </span>
      ),
    },
    {
      key: 'actions',
      header: t('common.actions'),
      cell: (r) => (
        <Button size="sm" variant="outline" onClick={() => void refresh({ shipmentId: r.shipment._id })} aria-label={t('call.refresh')}>
          <RefreshCw />
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select className="h-9 w-48" value={status ?? ''} onChange={(e) => setStatus(SHIPPING_STATUSES.find((s) => s === e.target.value))} aria-label={t('common.status')}>
          <option value="">{t('ordersX.all')}</option>
          {SHIPPING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`statuses.shipping.${s}`)}
            </option>
          ))}
        </Select>
      </div>
      <DataTable columns={columns} rows={rows} empty={t('tracking.empty')} />
      {paged.status === 'CanLoadMore' ? (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => paged.loadMore(25)}>
            {t('ordersX.loadMore')}
          </Button>
        </div>
      ) : null}
    </>
  );
}
