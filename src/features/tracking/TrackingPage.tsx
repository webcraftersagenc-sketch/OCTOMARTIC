import { useTranslation } from 'react-i18next';
import { headerColumns } from '@/components/data/columns';
import { DataTable } from '@/components/data/DataTable';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { TableToolbar } from '@/components/data/TableToolbar';

const TABS = ['byCompany', 'byCourier'] as const;

export function TrackingPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  const columns = headerColumns<{ id: string }>([
    tab === 'byCompany' ? t('orders.carrier') : t('tracking.byCourier'),
    t('tracking.trackingNumber'),
    t('common.status'),
    t('common.name'),
    t('orders.phone'),
    t('orders.check'),
    t('tracking.notes'),
    t('orders.wilaya'),
    t('orders.product'),
    t('orders.total'),
    t('tracking.confirmedBy'),
    t('common.actions'),
  ]);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`tracking.${k}`) }))} value={tab} onChange={setTab} />
      <TableToolbar />
      <DataTable columns={columns} rows={[]} empty={t('tracking.empty')} selectable />
    </>
  );
}
