import { useMemo, useState } from 'react';
import { CircleCheck, CircleX, DollarSign, Package, PhoneOff, Percent, TrendingUp, Truck, Undo2 } from 'lucide-react';
import { useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { DateRangeChips, type CustomRange, type DateRange } from '@/components/data/DateRangeChips';
import { rangeBounds, toIsoDay } from '@/components/data/dateRanges';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { useTab } from '@/hooks/useTab';
import { formatDzd, wilayaLabel } from '@/lib/format';
import { StatCard } from './StatCard';

const TABS = ['income', 'confirmation', 'delivery', 'top5'] as const;

export function StatisticsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [tab, setTab] = useTab(TABS);
  const [range, setRange] = useState<DateRange>('month');
  const [now] = useState(() => Date.now());
  const [custom, setCustom] = useState<CustomRange>(() => ({ from: toIsoDay(now - 29 * 86_400_000), to: toIsoDay(now) }));
  const bounds = useMemo(() => rangeBounds(range, now, custom), [range, now, custom]);
  const s = useQuery(api.stats.summary, bounds);
  const dzd = (n: number) => formatDzd(n, lang);
  const pct = (r: number | null | undefined) => (r === null || r === undefined ? '—' : `${Math.round(r * 100)}%`);
  const num = (n: number | undefined) => (n ?? 0).toLocaleString(lang);
  const inDelivery = s ? s.shipping.shipped + s.shipping.in_transit + s.shipping.out_for_delivery : 0;

  const tops = s
    ? {
        topProducts: s.top.products,
        topWilayas: s.top.wilayas.map((w) => ({ ...w, key: wilayaLabel(Number(w.key), lang) })),
        topAgents: s.top.agents,
        topSources: s.top.sources.map((x) => ({ ...x, key: t(`statuses.source.${x.key as 'manual'}`, { defaultValue: x.key }) })),
      }
    : null;

  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`stats.${k}`) }))} value={tab} onChange={setTab} />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        <DateRangeChips value={range} onChange={setRange} includeAllTime custom={custom} onCustomChange={setCustom} />
        <Button variant="outline" size="sm" onClick={() => setRange('month')}>
          {t('toolbar.reset')}
        </Button>
      </div>

      <section className="rounded-2xl border bg-background p-4 md:p-6">
        <h2 className="-mt-9 mb-4 inline-block rounded-full bg-primary px-4 py-1.5 font-semibold text-primary-foreground">{t(`stats.${tab}`)}</h2>
        {tab === 'income' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-3">
              <StatCard label={t('stats.totalIncome')} value={dzd(s?.income.total ?? 0)} icon={DollarSign} />
              <StatCard label={t('stats.deliveryExpenses')} value={dzd(s?.income.shippingCollected ?? 0)} icon={Truck} />
              <StatCard label={t('stats.netIncome')} value={dzd(s?.income.net ?? 0)} icon={TrendingUp} />
            </div>
            <DailyChart data={s?.daily ?? []} empty={t('stats.chartEmpty')} lang={lang} />
          </div>
        ) : null}
        {tab === 'confirmation' ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t('stats.confirmed')} value={num(s?.confirmation.confirmed)} icon={CircleCheck} />
            <StatCard label={t('stats.cancelled')} value={num(s?.confirmation.cancelled)} icon={CircleX} />
            <StatCard label={t('stats.noAnswer')} value={num(s?.confirmation.no_answer)} icon={PhoneOff} />
            <StatCard label={t('stats.confirmationRate')} value={pct(s?.confirmationRate)} icon={Percent} />
          </div>
        ) : null}
        {tab === 'delivery' ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t('stats.delivered')} value={num(s?.shipping.delivered)} icon={Package} />
            <StatCard label={t('stats.returned')} value={num(s?.shipping.returned)} icon={Undo2} />
            <StatCard label={t('stats.inDelivery')} value={num(inDelivery)} icon={Truck} />
            <StatCard label={t('stats.deliveryRate')} value={pct(s?.deliveryRate)} icon={Percent} />
          </div>
        ) : null}
        {tab === 'top5' ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(['topProducts', 'topWilayas', 'topAgents', 'topSources'] as const).map((k) => {
              const list = tops?.[k] ?? [];
              const max = Math.max(1, ...list.map((x) => x.value));
              return (
                <div key={k} className="rounded-xl border-2 border-primary/30 p-4">
                  <p className="mb-3 font-semibold">{t(`stats.${k}`)}</p>
                  {list.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">{t('stats.chartEmpty')}</p>
                  ) : (
                    <ol className="space-y-2 text-sm">
                      {list.map((x) => (
                        <li key={x.key}>
                          <div className="flex justify-between gap-2">
                            <span className="truncate">{x.key}</span>
                            <b className="tabular-nums">{x.value.toLocaleString(lang)}</b>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${(x.value / max) * 100}%` }} />
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}
        {s?.truncated ? <p className="mt-4 text-xs text-muted-foreground">* {s.total.toLocaleString(lang)}+</p> : null}
      </section>
    </>
  );
}

/** Orders per day as simple bars; no chart library needed for one series. */
function DailyChart({ data, empty, lang }: { data: { day: string; value: number }[]; empty: string; lang: string }) {
  if (data.length === 0) {
    return (
      <div className="grid min-h-64 place-items-center rounded-xl border-2 border-primary/30 bg-[linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:100%_2.5rem] p-4">
        <p className="rounded-md bg-background px-3 py-1 text-sm text-muted-foreground">{empty}</p>
      </div>
    );
  }
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex min-h-64 items-end gap-1 rounded-xl border-2 border-primary/30 p-4" dir="ltr">
      {data.map((d) => (
        <div key={d.day} className="group relative flex h-56 flex-1 flex-col justify-end" title={`${d.day}: ${formatDzd(d.value, lang)}`}>
          <div className="rounded-t bg-primary/80 transition group-hover:bg-primary" style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }} />
          <span className="mt-1 truncate text-center text-[10px] text-muted-foreground">{d.day.slice(5)}</span>
        </div>
      ))}
    </div>
  );
}
