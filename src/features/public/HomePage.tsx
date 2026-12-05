import { BarChart3, CheckCircle2, ListChecks, ShieldCheck, Truck, Undo2, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { FeatureGrid } from './FeatureGrid';

const SECTIONS: { key: 'orders' | 'returns' | 'tracking' | 'team' | 'stats' | 'security'; icon: LucideIcon }[] = [
  { key: 'orders', icon: ListChecks },
  { key: 'returns', icon: Undo2 },
  { key: 'tracking', icon: Truck },
  { key: 'team', icon: Users },
  { key: 'stats', icon: BarChart3 },
  { key: 'security', icon: ShieldCheck },
];

export function HomePage() {
  const { t } = useTranslation();
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-b from-primary/10 to-background">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:py-24 lg:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-primary/15 px-3 py-1 text-sm font-medium text-primary">{t('landing.heroBadge')}</span>
            <h1 className="mt-4 text-4xl leading-tight font-extrabold md:text-5xl">{t('landing.heroTitle')}</h1>
            <p className="mt-4 text-lg text-muted-foreground">{t('landing.heroSubtitle')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground shadow-lg shadow-primary/25">
                {t('landing.ctaPrimary')}
              </Link>
              <Link to="/pricing" className="rounded-lg border-2 border-primary/40 px-6 py-3 font-semibold">
                {t('landing.ctaSecondary')}
              </Link>
            </div>
            <dl className="mt-10 grid grid-cols-3 gap-4 text-center">
              {[
                ['+1000', t('landing.statsOrders')],
                ['−70%', t('landing.statsTime')],
                ['58', t('landing.statsWilayas')],
              ].map(([v, l]) => (
                <div key={l} className="rounded-xl border bg-background p-3">
                  <dt className="text-2xl font-bold text-primary" dir="ltr">
                    {v}
                  </dt>
                  <dd className="text-xs text-muted-foreground">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
          <DashboardPreview />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map(({ key, icon: Icon }) => (
            <article key={key} className="rounded-2xl border p-6 transition hover:border-primary/50 hover:shadow-md">
              <span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-6" />
              </span>
              <h2 className="mt-4 text-xl font-bold">{t(`landing.sections.${key}.title`)}</h2>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                {t(`landing.sections.${key}.points`, { returnObjects: true }).map((p) => (
                  <li key={p} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {p}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-muted/50 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="mb-8 text-center text-3xl font-bold">{t('landing.featuresTitle')}</h2>
          <FeatureGrid />
        </div>
      </section>

      <FinalCta />
    </>
  );
}

export function FinalCta() {
  const { t } = useTranslation();
  return (
    <section className="mx-auto max-w-6xl px-4 py-16">
      <div className="rounded-3xl bg-sidebar px-6 py-12 text-center text-white">
        <h2 className="text-3xl font-bold">{t('landing.finalTitle')}</h2>
        <p className="mt-3 text-white/75">{t('landing.finalSubtitle')}</p>
        <Link to="/signup" className="mt-6 inline-block rounded-lg bg-primary px-6 py-3 font-semibold text-primary-foreground">
          {t('landing.ctaPrimary')}
        </Link>
      </div>
    </section>
  );
}

/** A static, illustrative mini dashboard (no real data). */
function DashboardPreview() {
  const { t } = useTranslation();
  const rows = [
    { name: 'أمين ب.', wilaya: '16', status: 'confirmed' as const },
    { name: 'سارة ك.', wilaya: '31', status: 'no_answer' as const },
    { name: 'Yacine M.', wilaya: '09', status: 'postponed' as const },
    { name: 'نور ه.', wilaya: '25', status: 'new' as const },
  ];
  const tone = { confirmed: 'bg-emerald-100 text-emerald-800', no_answer: 'bg-orange-100 text-orange-800', postponed: 'bg-violet-100 text-violet-800', new: 'bg-sky-100 text-sky-800' };
  return (
    <div aria-hidden="true" className="rounded-2xl border bg-background p-4 shadow-2xl shadow-primary/10">
      <div className="mb-4 grid grid-cols-3 gap-2">
        {(['confirmed', 'no_answer', 'new'] as const).map((s, i) => (
          <div key={s} className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{t(`statuses.confirmation.${s}`)}</p>
            <p className="text-xl font-bold">{[128, 23, 41][i]}</p>
          </div>
        ))}
      </div>
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-sm">
            <span className="font-medium">{r.name}</span>
            <span className="text-muted-foreground" dir="ltr">
              {r.wilaya}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone[r.status]}`}>{t(`statuses.confirmation.${r.status}`)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
