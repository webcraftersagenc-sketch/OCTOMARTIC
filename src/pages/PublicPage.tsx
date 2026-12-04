import { useTranslation } from 'react-i18next';
import { Placeholder } from './Placeholder';

type Page = 'home' | 'features' | 'pricing' | 'privacy' | 'signIn' | 'signUp';

/** Temporary: each page gets its real component once the screenshots arrive. */
export function PublicPage({ page }: { page: Page }) {
  const { t } = useTranslation();
  const titles: Record<Page, string> = {
    home: t('nav.home'),
    features: t('nav.features'),
    pricing: t('nav.pricing'),
    privacy: t('nav.privacy'),
    signIn: t('auth.signIn'),
    signUp: t('auth.signUp'),
  };
  return <Placeholder title={titles[page]} />;
}
