import { useTranslation } from 'react-i18next';
import { headerColumns } from '@/components/data/columns';
import { DataTable } from '@/components/data/DataTable';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { SearchAddBar } from '@/components/data/SearchAddBar';

const TABS = ['confirmation', 'delivery', 'managers'] as const;

export function TeamPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  const columns = headerColumns<{ id: string }>([
    t('common.name'),
    t('orders.phone'),
    t('team.email'),
    t('common.status'),
    t('team.role'),
    t('team.startedAt'),
    t('common.actions'),
  ]);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`team.${k}`) }))} value={tab} onChange={setTab} />
      <SearchAddBar />
      <DataTable columns={columns} rows={[]} empty={t('team.empty')} />
    </>
  );
}
