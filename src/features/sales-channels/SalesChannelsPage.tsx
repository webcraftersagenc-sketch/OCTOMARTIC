import { useTranslation } from 'react-i18next';
import { headerColumns } from '@/components/data/columns';
import { DataTable } from '@/components/data/DataTable';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { SearchAddBar } from '@/components/data/SearchAddBar';

const TABS = ['stores', 'sheets', 'leads'] as const;

export function SalesChannelsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  const columns = headerColumns<{ id: string }>([t('sales.platform'), t('common.name'), t('common.status'), t('common.actions')]);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`sales.${k}`) }))} value={tab} onChange={setTab} />
      <SearchAddBar />
      <DataTable columns={columns} rows={[]} empty={t('sales.empty')} />
    </>
  );
}
