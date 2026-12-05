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
        {/* Google user data: the disclosure Google's OAuth verification asks for. */}
        <section id="google" className="space-y-3 pt-4">
          <h2 className="text-2xl font-bold">{t('googleX.termsTitle')}</h2>
          <p>
            {t('googleX.limitedUse')}{' '}
            <a className="text-primary underline" href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">
              Google API Services User Data Policy
            </a>
            {t('googleX.limitedUseTail')}
          </p>
          {(t('googleX.terms', { returnObjects: true }) as unknown as { h: string; p: string }[]).map((s) => (
            <div key={s.h}>
              <h3 className="font-semibold">{s.h}</h3>
              <p className="text-muted-foreground">{s.p}</p>
            </div>
          ))}
        </section>
        <p>
          <a className="text-primary underline" href={`mailto:${BRAND.supportEmail}`} dir="ltr">
            {BRAND.supportEmail}
          </a>
        </p>
      </div>
    </article>
  );
}
