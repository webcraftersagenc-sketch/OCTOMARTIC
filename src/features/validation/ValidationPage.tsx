import { useTranslation } from 'react-i18next';
import { ComingSoon } from '@/components/data/ComingSoon';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';

const TABS = ['send', 'returns', 'payment'] as const;

export function ValidationPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`validation.${k}`) }))} value={tab} onChange={setTab} />
      <ComingSoon />
    </>
  );
}
