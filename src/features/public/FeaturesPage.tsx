import { useTranslation } from 'react-i18next';
import { FeatureGrid } from './FeatureGrid';
import { FinalCta } from './HomePage';

export function FeaturesPage() {
  const { t } = useTranslation();
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="mb-3 text-center text-4xl font-extrabold">{t('landing.featuresTitle')}</h1>
        <p className="mx-auto mb-10 max-w-2xl text-center text-muted-foreground">{t('landing.heroSubtitle')}</p>
        <FeatureGrid />
      </section>
      <FinalCta />
    </>
  );
}
