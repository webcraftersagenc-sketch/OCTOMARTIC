import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { isLocale } from '@/i18n';
import { BRAND } from '@/config/brand';
import { PLANS } from '@/config/plans';
import { formatDzd } from '@/lib/format';
import { cn } from '@/lib/utils';

export function PricingPage() {
  const { t, i18n } = useTranslation();
  const lang = isLocale(i18n.language) ? i18n.language : 'ar';
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="text-center text-4xl font-extrabold">{t('pricingPage.title')}</h1>
      <p className="mt-3 mb-10 text-center text-muted-foreground">{t('pricingPage.subtitle')}</p>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((p) => (
          <article key={p.id} className={cn('relative flex flex-col rounded-2xl border-2 p-6', p.popular ? 'border-primary shadow-xl shadow-primary/15' : 'border-border')}>
            {p.popular ? (
              <span className="absolute -top-3 start-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-xs font-semibold text-primary-foreground rtl:translate-x-1/2">
                {t('pricingPage.popular')}
              </span>
            ) : null}
            <h2 className="text-xl font-bold">{p.name[lang]}</h2>
            <p className="mt-4 text-3xl font-extrabold">
              {p.price === null ? t('pricingPage.custom') : formatDzd(p.price, lang)}
              {p.price !== null ? <span className="text-sm font-normal text-muted-foreground"> {t('pricingPage.perMonth')}</span> : null}
            </p>
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              <li className="flex gap-2">
                <Check className="size-4 text-success" />
                {p.orders === null ? t('pricingPage.unlimited') : t('pricingPage.orders', { count: p.orders })}
              </li>
              <li className="flex gap-2">
                <Check className="size-4 text-success" />
                {t('pricingPage.allFeatures')}
              </li>
            </ul>
            {p.price === null ? (
              <a href={`mailto:${BRAND.supportEmail}`} className="mt-6 rounded-lg border-2 border-primary/40 py-2.5 text-center font-semibold">
                {t('pricingPage.contact')}
              </a>
            ) : (
              <Link to="/signup" className={cn('mt-6 rounded-lg py-2.5 text-center font-semibold', p.popular ? 'bg-primary text-primary-foreground' : 'border-2 border-primary/40')}>
                {t('pricingPage.choose')}
              </Link>
            )}
          </article>
        ))}
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">{t('landing.ctaPrimary')}</p>
    </section>
  );
}
