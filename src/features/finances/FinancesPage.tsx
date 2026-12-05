import { useTranslation } from 'react-i18next';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { BusinessPlan } from './BusinessPlan';
import { ConfirmationCalc } from './ConfirmationCalc';
import { DeliveryCalc } from './DeliveryCalc';
import { ProfitCalculator } from './ProfitCalculator';

const TABS = ['profit', 'confirmationCalc', 'deliveryCalc', 'business'] as const;

export function FinancesPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`finances.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'profit' ? <ProfitCalculator /> : tab === 'confirmationCalc' ? <ConfirmationCalc /> : tab === 'deliveryCalc' ? <DeliveryCalc /> : <BusinessPlan />}
    </>
  );
}
