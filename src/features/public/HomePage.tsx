import { useEffect, useState } from 'react';
import {
  ArrowUUpLeft,
  ChartBar,
  ChartLineUp,
  CheckCircle,
  ClipboardText,
  Clock,
  Headset,
  Lightning,
  MapPin,
  Package,
  PaperPlaneTilt,
  PlayCircle,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UsersThree,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { CARRIER_CATALOG } from '@shared/carriers/catalog';
import { WILAYAS, wilayaName } from '@shared/wilayas';
import { ForwardArrow } from '@/components/layout/PublicLayout';
import { cn } from '@/lib/utils';
import { FeatureGrid } from './FeatureGrid';

/**
 * Optional hero background artwork (served from /public). When set, it replaces the
 * HTML illustration on the hero's visual side.
 */
const HERO_ART: string | null = null;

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
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);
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
      <Faq />
      <FinalCta />
    </>
  );
}

function FeaturesTitle() {
  const { t } = useTranslation();
  return <h2 className="mb-8 text-center text-3xl font-bold">{t('landing.featuresTitle')}</h2>;
}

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

const HIGHLIGHTS: { key: 'support' | 'security' | 'speed'; icon: PhosphorIcon }[] = [
  { key: 'support', icon: Headset },
  { key: 'security', icon: ShieldCheck },
  { key: 'speed', icon: Lightning },
];

function Hero() {
  const { t } = useTranslation();
  return (
    <section className="relative -mt-20 overflow-hidden bg-gradient-to-b from-[oklch(0.96_0.03_295)] via-[oklch(0.975_0.02_295)] to-background pt-20 dark:from-[oklch(0.22_0.06_290)] dark:via-[oklch(0.18_0.04_290)]">
      {/* Decorative shapes */}
      <div className="pointer-events-none absolute -top-56 -end-40 size-[30rem] rounded-full bg-gradient-to-br from-primary/70 to-fuchsia-400/40 blur-[2px] max-lg:hidden" />
      <div className="pointer-events-none absolute -bottom-32 end-[30%] size-80 rounded-full bg-white/70 blur-3xl dark:bg-white/5" />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-10 pb-28 md:px-6 lg:grid-cols-2 lg:pt-16">
        <div className="relative z-10">
          <p className="inline-flex items-center gap-3 rounded-full bg-white/80 px-4 py-2 text-sm font-medium text-primary shadow-sm shadow-primary/10 dark:bg-white/10">
            {t('landing.heroTag')}
            <span className="h-4 w-px bg-primary/30" />
            <span className="inline-flex items-center gap-1.5 font-bold text-ink dark:text-white" dir="ltr">
              <img src="/brand/mark-128.png" alt="" className="size-5" />
              Tawsill
            </span>
          </p>
          <h1 className="mt-6 text-[2.6rem] leading-[1.2] font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.6rem] dark:text-white">
            {t('landing.heroTitleA')}{' '}
            <span className="relative inline-block bg-gradient-to-l from-primary to-fuchsia-500 bg-clip-text text-transparent">
              {t('landing.heroTitleB')}
              <svg aria-hidden="true" viewBox="0 0 300 20" preserveAspectRatio="none" className="absolute -bottom-3 start-0 h-3 w-full text-primary">
                <path d="M3 15 C 80 3, 200 3, 297 10" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
              </svg>
            </span>
          </h1>
          <p className="mt-8 max-w-xl text-lg leading-relaxed text-muted-foreground">{t('landing.heroLead')}</p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2.5 rounded-full bg-primary px-8 py-4 text-lg font-semibold text-primary-foreground shadow-xl shadow-primary/35 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              {t('nav.startNow')}
              <ForwardArrow className="size-5" />
            </Link>
            <a
              href="#how"
              className="inline-flex items-center gap-2.5 rounded-full bg-white px-7 py-4 text-lg font-semibold text-ink shadow-lg shadow-primary/10 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none dark:bg-white/10 dark:text-white"
            >
              <PlayCircle weight="fill" className="size-6" />
              {t('landing.howItWorks')}
            </a>
          </div>
          <ul className="mt-12 grid grid-cols-3">
            {HIGHLIGHTS.map(({ key, icon: Icon }) => (
              <li key={key} className="flex flex-col gap-1 border-s border-primary/15 px-3 first:border-s-0 first:ps-0 sm:px-5">
                <Icon weight="duotone" className="size-8 text-primary" />
                <span className="mt-1 font-bold">{t(`landing.highlights.${key}.title`)}</span>
                <span className="text-sm text-muted-foreground">{t(`landing.highlights.${key}.body`)}</span>
              </li>
            ))}
          </ul>
        </div>
        {HERO_ART ? <img src={HERO_ART} alt="" className="relative w-full" /> : <HeroArt />}
      </div>
    </section>
  );
}

const TRACK: { key: 'ordered' | 'shipped' | 'inTransit' | 'delivered'; icon: PhosphorIcon }[] = [
  { key: 'ordered', icon: ShoppingCart },
  { key: 'shipped', icon: Package },
  { key: 'inTransit', icon: Truck },
  { key: 'delivered', icon: CheckCircle },
];

/** Illustration built in HTML: a tilted tracking window, the brand parcel, and a stat card. The tracker animates once per loop. */
function HeroArt() {
  const { t } = useTranslation();
  const reduced = usePrefersReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => setTick((s) => (s + 1) % (TRACK.length + 2)), 1300);
    return () => window.clearInterval(id);
  }, [reduced]);
  const step = reduced ? TRACK.length - 1 : Math.min(tick, TRACK.length - 1);
  const done = step === TRACK.length - 1;
  const popular = CARRIER_CATALOG.filter((c) => c.popular).slice(0, 3);

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-xl lg:max-w-none">
      {/* Dotted globe */}
      <div className="absolute inset-x-[8%] top-0 aspect-square rounded-full bg-[radial-gradient(circle,oklch(0.6_0.15_295/0.35)_1.2px,transparent_1.6px)] [background-size:12px_12px] [mask-image:radial-gradient(circle,black_45%,transparent_70%)]" />
      <MapPin weight="fill" className="absolute top-[6%] start-[38%] size-9 text-primary drop-shadow-lg" />
      <MapPin weight="fill" className="absolute top-[30%] start-[8%] size-12 text-primary drop-shadow-lg" />
      <PaperPlaneTilt weight="fill" className="absolute top-[2%] start-[4%] size-16 -scale-x-100 text-primary drop-shadow-xl rtl:scale-x-100" />

      {/* Tracking window */}
      <div className="relative mt-16 ms-[6%] rotate-[-4deg] rounded-[1.75rem] border border-white bg-white/85 p-5 shadow-2xl shadow-primary/25 backdrop-blur dark:border-white/10 dark:bg-white/10 sm:p-7">
        <div className="mb-5 flex gap-2" dir="ltr">
          <span className="size-3 rounded-full bg-red-400" />
          <span className="size-3 rounded-full bg-amber-400" />
          <span className="size-3 rounded-full bg-emerald-400" />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-primary/5 px-4 py-3.5">
          <span className="flex items-center gap-3 text-lg font-bold">
            <CheckCircle weight="fill" className={cn('size-8 transition-colors duration-500', done ? 'text-success' : 'text-muted-foreground/40')} />
            {t('landing.tracker.done')}
          </span>
          <Package weight="duotone" className="size-9 text-ink/70 dark:text-white/70" />
        </div>
        <ol className="relative mt-7 grid grid-cols-4">
          <span className="absolute inset-x-[12.5%] top-5 h-1 rounded-full bg-primary/15" />
          <span
            className="absolute start-[12.5%] top-5 h-1 rounded-full bg-primary transition-all duration-700"
            style={{ width: `${(step / (TRACK.length - 1)) * 75}%` }}
          />
          {TRACK.map(({ key, icon: Icon }, i) => (
            <li key={key} className="relative flex flex-col items-center gap-2 text-center">
              <span
                className={cn(
                  'grid size-11 place-items-center rounded-full ring-4 ring-white transition-all duration-500 dark:ring-[oklch(0.25_0.05_290)]',
                  i <= step ? 'bg-primary text-white' : 'bg-primary/10 text-primary/50',
                  i === step && 'scale-110 shadow-lg shadow-primary/40',
                )}
              >
                <Icon weight="fill" className="size-5" />
              </span>
              <span className={cn('text-xs font-medium sm:text-sm', i <= step ? 'text-foreground' : 'text-muted-foreground')}>{t(`landing.tracker.${key}`)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-6 flex items-center gap-2.5 rounded-2xl bg-primary/5 px-4 py-3 text-sm font-medium">
          <Clock weight="duotone" className="size-6 text-primary" />
          {t('landing.tracker.auto')}
        </p>
      </div>

      {/* Brand parcel */}
      <div className="absolute -bottom-10 end-[-2%] grid size-36 rotate-[-8deg] place-items-center rounded-[2rem] bg-gradient-to-br from-fuchsia-500 via-primary to-indigo-700 shadow-2xl shadow-primary/50 sm:size-44">
        <Lightning weight="fill" className="size-20 text-white sm:size-24" />
        <span className="absolute -end-4 -bottom-4 grid size-14 place-items-center rounded-full bg-primary text-white ring-4 ring-white dark:ring-[oklch(0.2_0.05_290)]">
          <CheckCircle weight="bold" className="size-8" />
        </span>
      </div>

      {/* Stat card */}
      <div className="absolute start-[4%] -bottom-20 flex items-center gap-4 rounded-3xl bg-white px-5 py-4 shadow-xl shadow-primary/15 dark:bg-[oklch(0.25_0.05_290)]">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <ChartBar weight="fill" className="size-7" />
        </span>
        <span>
          <span className="block text-2xl font-bold" dir="ltr">
            +90
          </span>
          <span className="text-sm text-muted-foreground">{t('landing.statsCarriers')}</span>
        </span>
        <span className="flex -space-x-2 ps-2" dir="ltr">
          {popular.map((c) => (
            <span key={c.id} className="grid size-9 place-items-center rounded-full bg-ink text-[0.65rem] font-bold text-white ring-2 ring-white">
              {c.name.slice(0, 2).toUpperCase()}
            </span>
          ))}
          <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary ring-2 ring-white">
            <Plus weight="bold" className="size-4" />
          </span>
        </span>
      </div>
    </div>
  );
}

function Faq() {
  const { t } = useTranslation();
  const items = t('landing.faq', { returnObjects: true });
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-24 px-4 py-20">
      <h2 className="text-center text-3xl font-bold">{t('landing.faqTitle')}</h2>
      <div className="mt-10 space-y-3">
        {items.map((f) => (
          <details key={f.q} className="group rounded-2xl border-2 bg-background p-5 open:border-primary/40">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
              {f.q}
              <Plus weight="bold" className="size-5 shrink-0 text-primary transition-transform group-open:rotate-45" />
            </summary>
            <p className="mt-3 leading-relaxed text-muted-foreground">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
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
    <section id="how" className="scroll-mt-24 mx-auto max-w-6xl px-4 py-20">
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
