import { useTranslation } from 'react-i18next';
import { rate, simulateFunnel, type FunnelInput } from '@shared/finance';
import { Button } from '@/components/ui/button';
import { Metric, NumField, Panel, PeriodSelect } from './calcKit';
import { useFormat, useRealRates, useSavedState } from './calcHooks';

const INITIAL: FunnelInput = { leads: 100, confirmRate: 60, deliveryRate: 75, costPerLead: 200, price: 3500, productCost: 1200, deliveryCost: 0, returnFee: 200, confirmCost: 0 };

export function ConfirmationCalc() {
  const { t } = useTranslation();
  const f = useFormat();
  const [input, set] = useSavedState('confirmation', INITIAL);
  const { data, days, setDays, isManager } = useRealRates();
  const r = simulateFunnel(input);

  const total = data?.orders ?? 0;
  const confirmed = data?.confirmation.confirmed ?? 0;
  const cancelled = data?.confirmation.cancelled ?? 0;
  const closed = confirmed + cancelled;
  const realConfirm = rate(confirmed, closed);
  const delivered = data?.shipping.delivered ?? 0;
  const returned = (data?.shipping.returned ?? 0) + (data?.shipping.failed ?? 0);
  const realDelivery = rate(delivered, delivered + returned);

  return (
    <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <div className="grid gap-4">
        <Panel
          title={t('calc.real')}
          action={
            isManager ? (
              <div className="flex items-center gap-2">
                <PeriodSelect days={days} onChange={setDays} />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={realConfirm === null && realDelivery === null}
                  onClick={() => set({ ...(realConfirm !== null ? { confirmRate: Math.round(realConfirm) } : {}), ...(realDelivery !== null ? { deliveryRate: Math.round(realDelivery) } : {}) })}
                >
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
          ) : total === 0 ? (
            <p className="text-sm text-muted-foreground">{t('calc.noData')}</p>
          ) : (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Metric label={t('calc.orders')} value={f.num(total)} />
                <Metric label={t('calc.confirmed')} value={f.num(confirmed)} />
                <Metric label={t('calc.cancelled')} value={f.num(cancelled)} />
                <Metric label={t('calc.confirmRate')} value={f.pct(realConfirm)} tone={realConfirm !== null && realConfirm >= 50 ? 'good' : 'bad'} />
              </div>
              {data.agents.length > 0 ? (
                <div className="overflow-x-auto">
                  <p className="mb-2 text-sm font-semibold">{t('calc.agents')}</p>
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr className="[&>th]:py-1 [&>th]:text-start">
                        <th>{t('calc.agent')}</th>
                        <th>{t('calc.calls')}</th>
                        <th>{t('calc.confirmed')}</th>
                        <th>{t('calc.cancelled')}</th>
                        <th>{t('calc.confirmRate')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {data.agents.map((a) => (
                        <tr key={a.name} className="[&>td]:py-1.5 tabular-nums">
                          <td>{a.name}</td>
                          <td>{a.calls}</td>
                          <td className="text-success">{a.confirmed}</td>
                          <td className="text-destructive">{a.cancelled}</td>
                          <td>{f.pct(rate(a.confirmed, a.confirmed + a.cancelled))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          )}
        </Panel>

        <Panel title={t('calc.simulator')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField label={t('calc.leads')} value={input.leads} onChange={(leads) => set({ leads })} />
            <NumField label={t('calc.costPerLead')} value={input.costPerLead} onChange={(costPerLead) => set({ costPerLead })} suffix={t('common.dzd')} />
            <NumField label={t('calc.confirmRate')} value={input.confirmRate} onChange={(confirmRate) => set({ confirmRate: Math.min(100, confirmRate) })} suffix="%" />
            <NumField label={t('calc.deliveryRate')} value={input.deliveryRate} onChange={(deliveryRate) => set({ deliveryRate: Math.min(100, deliveryRate) })} suffix="%" />
            <NumField label={t('calc.price')} value={input.price} onChange={(price) => set({ price })} suffix={t('common.dzd')} />
            <NumField label={t('calc.productCost')} value={input.productCost} onChange={(productCost) => set({ productCost })} suffix={t('common.dzd')} />
            <NumField label={t('calc.deliveryCost')} value={input.deliveryCost} onChange={(deliveryCost) => set({ deliveryCost })} suffix={t('common.dzd')} />
            <NumField label={t('calc.returnFee')} value={input.returnFee} onChange={(returnFee) => set({ returnFee })} suffix={t('common.dzd')} />
            <NumField label={t('calc.confirmCost')} value={input.confirmCost} onChange={(confirmCost) => set({ confirmCost })} suffix={t('common.dzd')} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t('calc.saved')}</p>
        </Panel>
      </div>

      <Panel title={t('calc.results')} className="h-fit xl:sticky xl:top-20">
        <div className="grid grid-cols-2 gap-2">
          <Metric big label={t('calc.profit')} value={f.dzd(r.profit)} tone={r.profit >= 0 ? 'good' : 'bad'} />
          <Metric label={t('calc.confirmedOrders')} value={f.num(r.confirmed, 1)} />
          <Metric label={t('calc.deliveredOrders')} value={f.num(r.delivered, 1)} />
          <Metric label={t('calc.returnedOrders')} value={f.num(r.returned, 1)} />
          <Metric label={t('calc.revenue')} value={f.dzd(r.revenue)} />
          <Metric label={t('calc.totalCost')} value={f.dzd(r.totalCost)} />
          <Metric label={t('calc.profitPerDelivered')} value={f.dzd(r.profitPerDelivered)} tone={(r.profitPerDelivered ?? 0) >= 0 ? 'good' : 'bad'} />
          <Metric label={t('calc.costPerConfirmed')} value={f.dzd(r.costPerConfirmed)} />
          <Metric label={t('calc.costPerDelivered')} value={f.dzd(r.costPerDelivered)} />
          <Metric big label={t('calc.maxCostPerLead')} value={f.dzd(r.maxCostPerLead)} tone={r.maxCostPerLead !== null && input.costPerLead <= r.maxCostPerLead ? 'good' : 'bad'} />
        </div>
      </Panel>
    </div>
  );
}
