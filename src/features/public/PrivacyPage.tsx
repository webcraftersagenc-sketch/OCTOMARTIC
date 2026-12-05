import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';

export function PrivacyPage() {
  const { t } = useTranslation();
  return (
    <article className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="text-4xl font-extrabold">{t('privacyPage.title')}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t('privacyPage.updated')}</p>
      <div className="mt-8 space-y-4 leading-relaxed">
        {t('privacyPage.body', { returnObjects: true }).map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p>
          <a className="text-primary underline" href={`mailto:${BRAND.supportEmail}`} dir="ltr">
            {BRAND.supportEmail}
          </a>
        </p>
      </div>
    </article>
  );
}
