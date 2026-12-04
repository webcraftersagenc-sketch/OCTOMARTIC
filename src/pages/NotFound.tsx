import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';

export function NotFound() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">404</h1>
      <p className="mt-3 text-muted-foreground">{t('common.notFound')}</p>
      <Link to="/" className="mt-6 inline-block text-primary underline">
        {t('common.backHome')}
      </Link>
    </section>
  );
}
