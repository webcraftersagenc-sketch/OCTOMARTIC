import { useState } from 'react';
import { CircleCheck, CircleX, DollarSign, Filter, Package, PhoneOff, Percent, TrendingUp, Truck, Undo2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DateRangeChips, type DateRange } from '@/components/data/DateRangeChips';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/input';
import { StatCard } from './StatCard';

const TABS = ['income', 'confirmation', 'delivery', 'top5'] as const;

export function StatisticsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  const [range, setRange] = useState<DateRange>('today');
  const dzd = (n: number) => `${n.toLocaleString()} ${t('common.dzd')}`;

  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`stats.${k}`) }))} value={tab} onChange={setTab} />

      <div className="mb-5 flex flex-wrap items-end gap-3">
        {(['source', 'deliveryCompany', 'product'] as const).map((f) => (
          <label key={f} className="flex flex-col gap-1 text-xs font-medium">
            {t(`stats.${f}`)}
            <Select className="h-9 w-40" defaultValue="">
              <option value="">{t('stats.choose')}</option>
            </Select>
          </label>
        ))}
        <DateRangeChips value={range} onChange={setRange} includeAllTime />
        <Button variant="outline" size="sm" onClick={() => setRange('today')}>
          {t('toolbar.reset')}
        </Button>
        <Button variant="outline" size="icon" aria-label={t('toolbar.filter')} className="size-8">
          <Filter />
        </Button>
      </div>

      <section className="rounded-2xl border bg-background p-4 md:p-6">
        <h2 className="-mt-9 mb-4 inline-block rounded-full bg-primary px-4 py-1.5 font-semibold text-primary-foreground">
          {t(`stats.${tab}`)}
        </h2>
        {tab === 'income' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid gap-3">
              <StatCard label={t('stats.totalIncome')} value={dzd(0)} icon={DollarSign} />
              <StatCard label={t('stats.deliveryExpenses')} hint={t('stats.deliveryExpensesHint')} value={dzd(0)} icon={Truck} />
              <StatCard label={t('stats.netIncome')} value={dzd(0)} icon={TrendingUp} />
            </div>
            <EmptyChart label={t('stats.chartEmpty')} />
          </div>
        ) : null}
        {tab === 'confirmation' ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t('stats.confirmed')} value="0" icon={CircleCheck} />
            <StatCard label={t('stats.cancelled')} value="0" icon={CircleX} />
            <StatCard label={t('stats.noAnswer')} value="0" icon={PhoneOff} />
            <StatCard label={t('stats.confirmationRate')} value="0%" icon={Percent} />
          </div>
        ) : null}
        {tab === 'delivery' ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={t('stats.delivered')} value="0" icon={Package} />
            <StatCard label={t('stats.returned')} value="0" icon={Undo2} />
            <StatCard label={t('stats.inDelivery')} value="0" icon={Truck} />
            <StatCard label={t('stats.deliveryRate')} value="0%" icon={Percent} />
          </div>
        ) : null}
        {tab === 'top5' ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(['topProducts', 'topWilayas', 'topAgents', 'topCarriers', 'topSources'] as const).map((k) => (
              <div key={k} className="rounded-xl border-2 border-primary/30 p-4">
                <p className="mb-3 font-semibold">{t(`stats.${k}`)}</p>
                <p className="py-6 text-center text-sm text-muted-foreground">{t('stats.chartEmpty')}</p>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="grid min-h-64 place-items-center rounded-xl border-2 border-primary/30 bg-[linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-[size:100%_2.5rem] p-4">
      <p className="rounded-md bg-background px-3 py-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
