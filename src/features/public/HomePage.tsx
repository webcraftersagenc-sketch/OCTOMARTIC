import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUUpLeft,
  CaretLeft,
  CaretRight,
  ChartLineUp,
  ClipboardText,
  Lightning,
  MagnifyingGlass,
  Plugs,
  Plus,
  ShieldCheck,
  Storefront,
  Truck,
  UsersThree,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { CARRIER_CATALOG } from '@shared/carriers/catalog';
import { matchWilaya, WILAYAS, wilayaName } from '@shared/wilayas';
import { ForwardArrow } from '@/components/layout/PublicLayout';
import { cn } from '@/lib/utils';

const WRAP = 'mx-auto w-[min(1200px,calc(100%-32px))]';
const CARD =
  'border border-[#e3d5ff] bg-[linear-gradient(145deg,#fff,#f2ebff)] shadow-[0_12px_28px_rgba(106,54,220,.18)] dark:border-white/10 dark:bg-[linear-gradient(145deg,#1d0a45,#150535)]';

type Locale = 'ar' | 'fr' | 'en';
function useLocale(): Locale {
  const { i18n } = useTranslation();
  return i18n.language === 'fr' || i18n.language === 'en' ? i18n.language : 'ar';
}

export function HomePage() {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);
  return (
    <>
      <Hero />
      <WilayaSection />
      <Steps />
      <Features />
      <Platforms />
      <QuickLinks />
      <Faq />
    </>
  );
}

/* ------------------------------------------------------------------ hero */

function Hero() {
  const { t } = useTranslation();
  return (
    <section className="relative isolate flex min-h-[calc(100dvh-82px)] items-center overflow-hidden max-sm:min-h-[calc(100dvh-68px)]">
      {/* Full-screen brand artwork (public/brand/hero-art.webp, from design/home-hero-bg.png) */}
      <img src="/brand/hero-art.webp" alt="" width={1672} height={941} className="absolute inset-0 -z-20 size-full object-cover object-[25%_70%]" />
      {/* Fade behind the text so it stays readable over the map */}
      <div className="absolute inset-0 -z-10 bg-white/75 sm:bg-transparent sm:ltr:bg-gradient-to-r sm:rtl:bg-gradient-to-l from-white/95 via-white/80 to-transparent dark:from-[#0d0026]/95 dark:via-[#0d0026]/80 max-sm:dark:bg-[#0d0026]/80" />
      <div className={cn(WRAP, 'py-16')}>
        <div className="max-w-xl text-[#180b3d] dark:text-white">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#d9c6ff] bg-white/80 px-4 py-1.5 text-sm font-medium text-[#7026f5] shadow-sm backdrop-blur dark:border-white/15 dark:bg-white/10 dark:text-[#e4d2ff]">
            <Lightning weight="fill" className="size-4 text-[#ffb91c]" />
            {t('landing.heroTag')}
          </p>
          <h1 className="mt-5 text-4xl leading-[1.2] font-bold tracking-tight text-balance md:text-[3.5rem]">
            {t('landing.heroTitleA')}{' '}
            <span className="bg-[linear-gradient(90deg,#7026f5,#b46aff)] bg-clip-text text-transparent">{t('landing.heroTitleB')}</span>
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-[#180b3d]/75 dark:text-white/75">{t('landing.heroLead')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2.5 rounded-full bg-[linear-gradient(145deg,#b46aff,#6500ed)] px-8 py-3.5 text-lg font-semibold text-white shadow-[0_12px_28px_rgba(106,54,220,.35)] transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#b46aff]/50 focus-visible:outline-none"
            >
              {t('landing.ctaPrimary')}
              <ForwardArrow className="size-5" />
            </Link>
            <a
              href="#how"
              className="inline-flex items-center rounded-full border border-[#e3d5ff] bg-white/90 px-7 py-3.5 text-lg font-semibold shadow-[0_7px_18px_rgba(106,54,220,.14)] transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-[#b46aff]/50 focus-visible:outline-none dark:border-white/15 dark:bg-white/10"
            >
              {t('landing.howItWorks')}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Dark band with the live wilaya lookup. */
function WilayaSection() {
  const { t } = useTranslation();
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_0%,#4d00bd_0%,#22005e_46%,#11002e_100%)] py-16 text-white">
      <div className="pointer-events-none absolute -top-[150px] -left-[10%] h-[230px] w-[75vw] rotate-[-18deg] rounded-[50%] border-2 border-[#b05fff]/40" />
      <div className="pointer-events-none absolute -right-[12%] -bottom-[130px] h-[180px] w-[55vw] rotate-[-18deg] rounded-[50%] border-2 border-[#b05fff]/40" />
      <div className="relative mx-auto w-[min(860px,calc(100%-32px))]">
        <h2 className="mb-8 text-center text-3xl font-bold text-balance">{t('landing.wilayasTitle')}</h2>
        <WilayaPanel />
      </div>
    </section>
  );
}

/** The tracking panel: a live wilaya lookup over all 69 wilaya tiles. New wilayas glow gold. */
function WilayaPanel() {
  const { t } = useTranslation();
  const locale = useLocale();
  const [query, setQuery] = useState('');
  const match = useMemo(() => (query.trim() ? matchWilaya(query) : undefined), [query]);
  return (
    <div
      id="wilayas"
      className="scroll-mt-28 rounded-[26px] border border-[#8d42ff] bg-[#190046]/65 p-5 shadow-[0_0_35px_rgba(119,39,255,.4),inset_0_1px_15px_#ffffff14] max-sm:p-3.5"
    >
      <form role="search" className="mb-4 flex gap-3" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor="wilaya-search" className="sr-only">
          {t('landing.wilayaPanelTitle')}
        </label>
        <input
          id="wilaya-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('landing.wilayaSearch')}
          className="h-12 min-w-0 flex-1 rounded-[14px] border border-[#7551a9] bg-[#4a3276] px-4 text-white outline-none placeholder:text-white/45 focus:border-[#b46aff] focus:ring-2 focus:ring-[#b46aff]/40"
        />
        <button
          type="submit"
          aria-label={t('landing.wilayaSearchButton')}
          className="grid h-12 w-[58px] shrink-0 place-items-center rounded-[14px] bg-[linear-gradient(145deg,#b46aff,#6500ed)] shadow-[0_0_20px_#8b2dff]"
        >
          <MagnifyingGlass weight="bold" className="size-6" />
        </button>
      </form>
      <p className="mb-3 min-h-6 text-sm text-white/80" aria-live="polite">
        {query.trim() ? (
          match ? (
            <>
              <span className="font-bold text-[#ffc62e]" dir="ltr">
                {String(match).padStart(2, '0')}
              </span>{' '}
              {wilayaName(match, locale)}
            </>
          ) : (
            t('landing.wilayaNone')
          )
        ) : (
          t('landing.wilayaPanelTitle')
        )}
      </p>
      <ul className="grid grid-cols-12 gap-2 max-sm:gap-1.5" dir="ltr">
        {WILAYAS.map((w) => {
          const isNew = w.code > 58;
          const hit = w.code === match;
          return (
            <li
              key={w.code}
              title={wilayaName(w.code, locale)}
              className={cn(
                'grid aspect-[1.1] place-items-center rounded-[7px] text-[0.7rem] font-semibold tabular-nums transition max-sm:text-[0.55rem]',
                hit
                  ? 'scale-125 bg-white text-[#21005d] shadow-[0_0_18px_#fff]'
                  : isNew
                    ? 'bg-[linear-gradient(145deg,#ffdf67,#ffb91c)] text-[#21005d] shadow-[0_0_12px_#ffca3a55]'
                    : 'border border-[#5b3690] bg-[#40226f] text-white/55',
              )}
            >
              {String(w.code).padStart(2, '0')}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-center gap-2 text-xs text-white/60">
        <span className="size-3 rounded-sm bg-[#ffc62e]" />
        {t('landing.wilayaLegendNew')}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------- sections */

function SectionTitle({ children }: { children: string }) {
  return (
    <div className="mb-11 flex items-center justify-center gap-5">
      <span className="h-[3px] w-24 rounded bg-[linear-gradient(90deg,transparent,#7026f5)] max-sm:w-10" />
      <h2 className="text-center text-2xl font-bold md:text-3xl">{children}</h2>
      <span className="h-[3px] w-24 rotate-180 rounded bg-[linear-gradient(90deg,transparent,#7026f5)] max-sm:w-10" />
    </div>
  );
}

function Steps() {
  const { t } = useTranslation();
  const steps = t('landing.steps', { returnObjects: true });
  return (
    <section id="how" className={cn(WRAP, 'scroll-mt-24 pt-16 pb-12')}>
      <SectionTitle>{t('landing.stepsTitle')}</SectionTitle>
      <ol className="relative grid gap-x-5 gap-y-12 pt-7 sm:grid-cols-2 lg:grid-cols-4">
        <span className="absolute inset-x-[12%] top-7 hidden h-[3px] bg-[#9e6aff] lg:block" />
        {steps.map((s, i) => (
          <li key={s.title} className="relative pt-3.5">
            <span className="absolute -top-[25px] left-1/2 z-10 grid size-[54px] -translate-x-1/2 place-items-center rounded-full border-[5px] border-[#f8f5ff] bg-[linear-gradient(145deg,#e6d8ff,#a77aff)] text-lg font-bold text-[#21005d] shadow-[0_12px_28px_rgba(106,54,220,.18)] dark:border-[#0d0026]">
              {i + 1}
            </span>
            <div className={cn(CARD, 'h-full rounded-[25px] px-5 pt-9 pb-6 text-center')}>
              <h3 className="text-lg font-bold">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#180b3d]/70 dark:text-white/65">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const FEATURES: { key: 'orders' | 'returns' | 'tracking' | 'team' | 'stats' | 'security'; icon: PhosphorIcon }[] = [
  { key: 'orders', icon: ClipboardText },
  { key: 'returns', icon: ArrowUUpLeft },
  { key: 'tracking', icon: Truck },
  { key: 'team', icon: UsersThree },
  { key: 'stats', icon: ChartLineUp },
  { key: 'security', icon: ShieldCheck },
];

function Features() {
  const { t } = useTranslation();
  return (
    <section className={cn(WRAP, 'pt-6 pb-14')}>
      <SectionTitle>{t('landing.featuresCardsTitle')}</SectionTitle>
      <div className="grid gap-[18px] sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ key, icon: Icon }) => {
          const points = t(`landing.sections.${key}.points`, { returnObjects: true });
          return (
            <article key={key} className={cn(CARD, 'flex min-h-[108px] items-center gap-4 rounded-3xl px-5 py-[18px]')}>
              <span className="grid size-[62px] shrink-0 place-items-center rounded-[18px] bg-[linear-gradient(145deg,#e8d9ff,#c7a7ff)] text-[#5a0be4] shadow-[inset_0_2px_6px_#fff,0_8px_16px_rgba(106,54,220,.25)]">
                <Icon weight="duotone" className="size-8" />
              </span>
              <div className="min-w-0">
                <h3 className="font-bold">{t(`landing.sections.${key}.title`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#180b3d]/70 dark:text-white/65">{points[0]}</p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function Platforms() {
  const { t } = useTranslation();
  const popular = CARRIER_CATALOG.filter((c) => c.popular).slice(0, 7);
  const rest = CARRIER_CATALOG.length - popular.length;
  return (
    <section id="carriers" className={cn(WRAP, 'scroll-mt-24 pt-3 pb-12')}>
      <SectionTitle>{t('landing.carriersTitle')}</SectionTitle>
      <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 lg:grid-cols-8">
        {popular.map((c) => (
          <li key={c.id} className={cn(CARD, 'grid h-[78px] place-items-center rounded-[22px] px-2 text-center text-sm font-bold max-sm:h-[62px]')} dir="ltr">
            {c.name}
          </li>
        ))}
        <li className="grid h-[78px] place-items-center rounded-[22px] bg-[linear-gradient(145deg,#b46aff,#6500ed)] px-2 text-center text-sm font-bold text-white shadow-[0_0_20px_#8b2dff80] max-sm:h-[62px]">
          {t('landing.carriersMore', { count: rest })}
        </li>
      </ul>
    </section>
  );
}

function QuickLinks() {
  const { t, i18n } = useTranslation();
  const Caret = i18n.dir() === 'rtl' ? CaretLeft : CaretRight;
  const links: { to: string; label: string; icon: PhosphorIcon }[] = [
    { to: '/features', label: t('nav.features'), icon: Lightning },
    { to: '/pricing', label: t('nav.pricing'), icon: ChartLineUp },
    { to: '/#how', label: t('landing.howItWorks'), icon: ClipboardText },
    { to: '/#wilayas', label: t('landing.quickWilayas'), icon: Truck },
    { to: '/#carriers', label: t('landing.carriersTitle'), icon: Plugs },
    { to: '/#faq', label: t('nav.faq'), icon: UsersThree },
    { to: '/#contact', label: t('nav.contact'), icon: Storefront },
    { to: '/privacy', label: t('nav.privacy'), icon: ShieldCheck },
    { to: '/login', label: t('auth.signIn'), icon: ArrowUUpLeft },
    { to: '/signup', label: t('auth.signUp'), icon: Plus },
  ];
  return (
    <section className={cn(WRAP, 'pb-16')}>
      <SectionTitle>{t('landing.quickTitle')}</SectionTitle>
      <div className="grid grid-cols-2 gap-3.5 max-sm:gap-2.5 md:grid-cols-5">
        {links.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className={cn(
              CARD,
              'flex h-12 items-center justify-between gap-2 rounded-[30px] px-[18px] text-sm font-semibold shadow-[0_7px_18px_rgba(106,54,220,.14)] transition hover:-translate-y-0.5 hover:border-[#b46aff] max-sm:h-11',
            )}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Icon weight="duotone" className="size-5 shrink-0 text-[#7026f5]" />
              <span className="truncate">{label}</span>
            </span>
            <Caret weight="bold" className="size-4 shrink-0 text-[#7026f5]" />
          </Link>
        ))}
      </div>
    </section>
  );
}

function Faq() {
  const { t } = useTranslation();
  const items = t('landing.faq', { returnObjects: true });
  return (
    <section id="faq" className="mx-auto w-[min(820px,calc(100%-32px))] scroll-mt-24 pb-24">
      <SectionTitle>{t('landing.faqTitle')}</SectionTitle>
      <div className="space-y-3">
        {items.map((f) => (
          <details key={f.q} className={cn(CARD, 'group rounded-3xl p-5 open:border-[#b46aff]')}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
              {f.q}
              <Plus weight="bold" className="size-5 shrink-0 text-[#7026f5] transition-transform group-open:rotate-45" />
            </summary>
            <p className="mt-3 leading-relaxed text-[#180b3d]/70 dark:text-white/65">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function FinalCta() {
  const { t } = useTranslation();
  return (
    <section className={cn(WRAP, 'py-16')}>
      <div className="relative overflow-hidden rounded-[2rem] bg-[radial-gradient(ellipse_at_50%_0%,#4d00bd_0%,#22005e_60%,#11002e_100%)] px-6 py-14 text-center text-white">
        <h2 className="relative text-3xl font-bold">{t('landing.finalTitle')}</h2>
        <p className="relative mt-3 text-white/75">{t('landing.finalSubtitle')}</p>
        <Link
          to="/signup"
          className="relative mt-7 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(145deg,#b46aff,#6500ed)] px-7 py-3.5 font-semibold shadow-[0_0_24px_#8b2dff]"
        >
          {t('landing.ctaPrimary')}
          <ForwardArrow className="size-4" />
        </Link>
      </div>
    </section>
  );
}
