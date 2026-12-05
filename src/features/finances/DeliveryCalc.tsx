import { useTranslation } from 'react-i18next';
import { deliveryUnit, rate, type DeliveryUnitInput } from '@shared/finance';
import { Button } from '@/components/ui/button';
import { carrierName, wilayaLabel } from '@/lib/format';
import { Metric, NumField, Panel, PeriodSelect } from './calcKit';
import { useFormat, useRealRates, useSavedState } from './calcHooks';

const INITIAL: DeliveryUnitInput = { price: 3000, productCost: 1500, customerFee: 400, carrierFee: 500, returnFee: 200, deliveryRate: 75 };

function RateTable({ rows, label }: { rows: { key: string; name: string; total: number; delivered: number; returned: number }[]; label: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  if (rows.length === 0) return null;
  return (
    <div className="overflow-x-auto">
      <p className="mb-2 text-sm font-semibold">{label}</p>
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr className="[&>th]:py-1 [&>th]:text-start">
            <th />
            <th>{t('calc.shipped')}</th>
            <th>{t('calc.delivered')}</th>
            <th>{t('calc.returned')}</th>
            <th>{t('calc.deliveryRate')}</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => {
            const dr = rate(r.delivered, r.delivered + r.returned);
            return (
              <tr key={r.key} className="[&>td]:py-1.5 tabular-nums">
                <td dir="auto">{r.name}</td>
                <td>{r.total}</td>
                <td className="text-success">{r.delivered}</td>
                <td className="text-destructive">{r.returned}</td>
                <td className={dr !== null && dr < 60 ? 'font-semibold text-destructive' : ''}>{f.pct(dr)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function DeliveryCalc() {
  const { t, i18n } = useTranslation();
  const f = useFormat();
  const [input, set] = useSavedState('delivery', INITIAL);
  const { data, days, setDays, isManager } = useRealRates();
  const r = deliveryUnit(input);

  const delivered = data?.shipping.delivered ?? 0;
  const returned = (data?.shipping.returned ?? 0) + (data?.shipping.failed ?? 0);
  const realDelivery = rate(delivered, delivered + returned);
  const carriers = (data?.byCarrier ?? []).map((c) => ({ key: c.carrier, name: carrierName(c.carrier), ...c })).sort((a, b) => b.total - a.total);
  const wilayas = (data?.byWilaya ?? [])
    .filter((w) => w.delivered + w.returned > 0)
    .map((w) => ({ key: String(w.wilayaCode), name: wilayaLabel(w.wilayaCode, i18n.language), ...w }))
    .sort((a, b) => b.returned / (b.delivered + b.returned) - a.returned / (a.delivered + a.returned))
    .slice(0, 10);

  return (
    <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <div className="grid gap-4">
        <Panel
          title={t('calc.real')}
          action={
            isManager ? (
              <div className="flex items-center gap-2">
                <PeriodSelect days={days} onChange={setDays} />
                <Button size="sm" variant="outline" disabled={realDelivery === null} onClick={() => realDelivery !== null && set({ deliveryRate: Math.round(realDelivery) })}>
                  {t('calc.useReal')}
                </Button>
              </div>
            ) : null
          }
        >
          {!isManager ? (
            <p className="text-sm text-muted-foreground">{t('calc.managersOnly')}</p>
          ) : data === undefined ? (
            <p className="text-sm text-muted-foreground">…</p>
          ) : data.shipments === 0 ? (
            <p className="text-sm text-muted-foreground">{t('calc.noData')}</p>
          ) : (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label={t('calc.shipped')} value={f.num(data.shipments)} />
                <Metric label={t('calc.delivered')} value={f.num(delivered)} />
                <Metric label={t('calc.returned')} value={f.num(returned)} />
                <Metric label={t('calc.deliveryRate')} value={f.pct(realDelivery)} tone={realDelivery !== null && realDelivery >= 70 ? 'good' : 'bad'} />
              </div>
              <RateTable rows={carriers} label={t('calc.byCarrier')} />
              <RateTable rows={wilayas} label={t('calc.byWilaya')} />
            </div>
          )}
        </Panel>

        <Panel title={t('calc.simulator')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField label={t('calc.price')} value={input.price} onChange={(price) => set({ price })} suffix={t('common.dzd')} />
            <NumField label={t('calc.productCost')} value={input.productCost} onChange={(productCost) => set({ productCost })} suffix={t('common.dzd')} />
            <NumField label={t('calc.customerFee')} value={input.customerFee} onChange={(customerFee) => set({ customerFee })} suffix={t('common.dzd')} />
            <NumField label={t('calc.carrierFee')} value={input.carrierFee} onChange={(carrierFee) => set({ carrierFee })} suffix={t('common.dzd')} />
            <NumField label={t('calc.returnFee')} value={input.returnFee} onChange={(returnFee) => set({ returnFee })} suffix={t('common.dzd')} />
            <NumField label={t('calc.deliveryRate')} value={input.deliveryRate} onChange={(deliveryRate) => set({ deliveryRate: Math.min(100, deliveryRate) })} suffix="%" />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t('calc.saved')}</p>
        </Panel>
      </div>

      <Panel title={t('calc.results')} className="h-fit xl:sticky xl:top-20">
        <div className="grid grid-cols-2 gap-2">
          <Metric big label={t('calc.profitPerShipped')} value={f.dzd(r.profitPerShipped)} tone={r.profitPerShipped >= 0 ? 'good' : 'bad'} />
          <Metric label={t('calc.profitPerDelivered')} value={f.dzd(r.profitPerDelivered)} tone={r.profitPerDelivered >= 0 ? 'good' : 'bad'} />
          <Metric label={t('calc.lossPerReturned')} value={f.dzd(-r.lossPerReturned)} tone="bad" />
          <Metric
            big
            label={t('calc.breakEvenRate')}
            value={r.breakEvenRate === null ? t('calc.alwaysLoss') : f.pct(r.breakEvenRate)}
            tone={r.breakEvenRate !== null && input.deliveryRate >= r.breakEvenRate ? 'good' : 'bad'}
          />
        </div>
      </Panel>
    </div>
  );
}
