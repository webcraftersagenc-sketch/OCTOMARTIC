import { useTranslation } from 'react-i18next';
import { Placeholder } from './Placeholder';

type Page = 'home' | 'features' | 'pricing' | 'privacy';

/** Temporary: the landing pages get their real components next. */
export function PublicPage({ page }: { page: Page }) {
  const { t } = useTranslation();
  const titles: Record<Page, string> = {
    home: t('nav.home'),
    features: t('nav.features'),
    pricing: t('nav.pricing'),
    privacy: t('nav.privacy'),
  };
  return <Placeholder title={titles[page]} />;
}
