import { useTranslation } from 'react-i18next';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { SearchAddBar } from '@/components/data/SearchAddBar';

const TABS = ['companies', 'announcedPrices', 'wilayaCompany', 'realPrices'] as const;

export function DeliveryPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`delivery.${k}`) }))} value={tab} onChange={setTab} />
      <SearchAddBar />
      <p className="py-6 text-center text-sm font-medium">{t('delivery.empty')}</p>
    </>
  );
}
