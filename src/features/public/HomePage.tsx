import { useEffect, useState } from 'react';
import {
  ChartLineUp,
  CheckCircle,
  ClipboardText,
  Package,
  PhoneCall,
  ShieldCheck,
  Storefront,
  Truck,
  UsersThree,
  ArrowUUpLeft,
  Coins,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { CARRIER_CATALOG } from '@shared/carriers/catalog';
import { WILAYAS, WILAYA_COUNT, wilayaName } from '@shared/wilayas';
import { cn } from '@/lib/utils';
import { FeatureGrid } from './FeatureGrid';

type SectionKey = 'orders' | 'returns' | 'tracking' | 'team' | 'stats' | 'security';

const SECTIONS: { key: SectionKey; icon: PhosphorIcon }[] = [
  { key: 'orders', icon: ClipboardText },
  { key: 'returns', icon: ArrowUUpLeft },
  { key: 'tracking', icon: Truck },
  { key: 'team', icon: UsersThree },
  { key: 'stats', icon: ChartLineUp },
  { key: 'security', icon: ShieldCheck },
];

export function HomePage() {
  return (
    <>
      <Hero />
      <WilayaWall />
      <Steps />
      <Sections />
      <Carriers />
      <section className="bg-muted/50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <FeaturesTitle />
          <FeatureGrid />
        </div>
      </section>
      <FinalCta />
    </>
  );
}

function FeaturesTitle() {
  const { t } = useTranslation();
  return <h2 className="mb-8 text-center text-3xl font-bold">{t('landing.featuresTitle')}</h2>;
}

function Hero() {
  const { t } = useTranslation();
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 end-[-10rem] size-[34rem] rounded-full bg-primary/10 blur-3xl" />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-20 md:pt-20 lg:grid-cols-[1.1fr_1fr]">
        <div className="relative">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-sm text-primary">
            <Package weight="duotone" className="size-4" />
            {t('landing.heroBadge')}
          </p>
          <h1 className="mt-5 text-4xl leading-[1.15] font-bold tracking-tight text-ink text-balance md:text-[3.4rem] dark:text-foreground">
            {t('landing.heroTitle')}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">{t('landing.heroSubtitle')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/signup"
              className="rounded-xl bg-primary px-6 py-3.5 font-semibold text-primary-foreground shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              {t('landing.ctaPrimary')}
            </Link>
            <Link
              to="/pricing"
              className="rounded-xl border-2 border-border px-6 py-3.5 font-semibold transition hover:border-primary/50 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              {t('landing.ctaSecondary')}
            </Link>
          </div>
          <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
            {[
              ['+90', t('landing.statsCarriers')],
              [String(WILAYA_COUNT), t('landing.statsWilayas')],
              ['10', t('landing.statsTrial')],
            ].map(([v, l]) => (
              <div key={l} className="flex items-baseline gap-2">
                <dt className="text-3xl font-bold text-primary tabular-nums" dir="ltr">
                  {v}
                </dt>
                <dd className="text-sm text-muted-foreground">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
        <OrderJourney />
      </div>
    </section>
  );
}

const JOURNEY: { key: 'new' | 'call' | 'confirmed' | 'shipped' | 'delivered'; icon: PhosphorIcon }[] = [
  { key: 'new', icon: Storefront },
  { key: 'call', icon: PhoneCall },
  { key: 'confirmed', icon: CheckCircle },
  { key: 'shipped', icon: Truck },
  { key: 'delivered', icon: Coins },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** The hero's single orchestrated motion: one illustrative order moving from the store to cash in hand. */
function OrderJourney() {
  const { t, i18n } = useTranslation();
  const reduced = usePrefersReducedMotion();
  const [step, setStep] = useState(reduced ? JOURNEY.length - 1 : 0);
  const locale = i18n.language === 'fr' || i18n.language === 'en' ? i18n.language : 'ar';

  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setStep((s) => (s + 1) % (JOURNEY.length + 1)), 1400);
    return () => window.clearInterval(id);
  }, [reduced]);

  const shown = reduced ? JOURNEY.length - 1 : Math.min(step, JOURNEY.length - 1);
  const done = shown === JOURNEY.length - 1;

  return (
    <figure className="relative">
      <div className="relative rounded-[1.75rem] bg-ink p-6 text-white shadow-2xl shadow-primary/25 md:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-white/60" dir="ltr">
              #1042
            </p>
            <p className="mt-1 text-xl font-semibold">أمين بن علي</p>
            <p className="text-sm text-white/70">
              {wilayaName(16, locale)} <span dir="ltr">· 0550 12 34 56</span>
            </p>
          </div>
          <p
            className={cn(
              'rounded-2xl px-4 py-2 text-lg font-bold tabular-nums transition-colors duration-500',
              done ? 'bg-saffron text-ink' : 'bg-white/10 text-white',
            )}
            dir="ltr"
          >
            3 500 DA
          </p>
        </div>

        <ol className="mt-7 space-y-1">
          {JOURNEY.map(({ key, icon: Icon }, i) => {
            const state = i < shown ? 'past' : i === shown ? 'now' : 'next';
            return (
              <li key={key} className="relative flex items-center gap-4 py-2">
                {i < JOURNEY.length - 1 ? (
                  <span
                    className={cn(
                      'absolute start-[1.2rem] top-11 h-[calc(100%-1.75rem)] w-0.5 rounded transition-colors duration-500',
                      i < shown ? 'bg-primary' : 'bg-white/15',
                    )}
                  />
                ) : null}
                <span
                  className={cn(
                    'relative z-10 grid size-10 shrink-0 place-items-center rounded-full transition-all duration-500',
                    state === 'next' && 'bg-white/8 text-white/40',
                    state === 'past' && 'bg-primary text-white',
                    state === 'now' && (i === JOURNEY.length - 1 ? 'scale-110 bg-saffron text-ink' : 'scale-110 bg-white text-ink'),
                  )}
                >
                  <Icon weight={state === 'next' ? 'regular' : 'fill'} className="size-5" />
                </span>
                <span className={cn('text-[0.95rem] transition-colors duration-500', state === 'next' ? 'text-white/40' : 'text-white')}>
                  {t(`landing.journey.${key}`)}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <figcaption className="mt-3 text-center text-xs text-muted-foreground">{t('landing.journeyCaption')}</figcaption>
    </figure>
  );
}

/** The signature band: every wilaya code, the way Algerians read them on plates and parcels. */
function WilayaWall() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'fr' || i18n.language === 'en' ? i18n.language : 'ar';
  return (
    <section className="bg-ink py-16 text-white">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-2xl">
          <h2 className="text-3xl leading-snug font-bold text-balance">{t('landing.wilayasTitle')}</h2>
          <p className="mt-3 text-white/70">{t('landing.wilayasSubtitle')}</p>
        </div>
        <ul className="mt-10 grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1.5" dir="ltr">
          {WILAYAS.map((w) => {
            const isNew = w.code > 58;
            return (
              <li
                key={w.code}
                title={wilayaName(w.code, locale)}
                className={cn(
                  'grid aspect-square place-items-center rounded-lg text-sm font-semibold tabular-nums transition-colors',
                  isNew ? 'bg-saffron text-ink' : 'bg-white/[0.07] text-white/80 hover:bg-primary hover:text-white',
                )}
              >
                {String(w.code).padStart(2, '0')}
                <span className="sr-only"> {wilayaName(w.code, locale)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

function Steps() {
  const { t } = useTranslation();
  const steps = t('landing.steps', { returnObjects: true });
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <h2 className="text-3xl font-bold">{t('landing.stepsTitle')}</h2>
      <ol className="mt-10 grid gap-8 md:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className="relative border-s-2 border-primary/20 ps-5">
            <span className="text-4xl font-bold text-primary/25 tabular-nums" dir="ltr">
              {i + 1}
            </span>
            <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Sections() {
  const { t } = useTranslation();
  return (
    <section className="border-y bg-muted/30 py-20">
      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-14 px-4 md:grid-cols-2">
        {SECTIONS.map(({ key, icon: Icon }) => (
          <article key={key} className="flex gap-5">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Icon weight="duotone" className="size-8" />
            </span>
            <div>
              <h2 className="text-xl font-bold">{t(`landing.sections.${key}.title`)}</h2>
              <ul className="mt-3 space-y-2 text-[0.95rem] text-muted-foreground">
                {t(`landing.sections.${key}.points`, { returnObjects: true }).map((p) => (
                  <li key={p} className="flex gap-2">
                    <CheckCircle weight="fill" className="mt-1 size-4 shrink-0 text-success" /> {p}
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Carriers() {
  const { t } = useTranslation();
  const popular = CARRIER_CATALOG.filter((c) => c.popular);
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 text-center">
      <h2 className="text-2xl font-bold">{t('landing.carriersTitle')}</h2>
      <ul className="mx-auto mt-8 flex max-w-4xl flex-wrap justify-center gap-2.5" dir="ltr">
        {popular.map((c) => (
          <li key={c.id} className="rounded-full border-2 px-4 py-2 text-sm font-semibold">
            {c.name}
          </li>
        ))}
        <li className="rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary" dir="auto">
          {t('landing.carriersMore', { count: CARRIER_CATALOG.length - popular.length })}
        </li>
      </ul>
    </section>
  );
}

export function FinalCta() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <div className="relative overflow-hidden rounded-[2rem] bg-primary px-6 py-14 text-center text-primary-foreground">
        <div className="pointer-events-none absolute -bottom-24 -start-16 size-72 rounded-full bg-saffron/30 blur-2xl" />
        <h2 className="relative text-3xl font-bold">{t('landing.finalTitle')}</h2>
        <p className="relative mt-3 text-primary-foreground/80">{t('landing.finalSubtitle')}</p>
        <Link
          to="/signup"
          className="relative mt-7 inline-block rounded-xl bg-white px-6 py-3.5 font-semibold text-primary transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
        >
          {t('landing.ctaPrimary')}
        </Link>
      </div>
    </section>
  );
}
