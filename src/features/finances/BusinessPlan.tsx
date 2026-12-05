import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { planBusiness } from '@shared/finance';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Metric, NumField, Panel } from './calcKit';
import { useFormat, useSavedState } from './calcHooks';

interface Cost {
  id: number;
  label: string;
  amount: number;
}

interface PlanState {
  costs: Cost[];
  targetProfit: number;
  profitPerDelivered: number;
  confirmRate: number;
  deliveryRate: number;
  costPerLead: number;
  workDays: number;
}

export function BusinessPlan() {
  const { t } = useTranslation();
  const f = useFormat();
  const defaults = t('calc.defaultCosts', { returnObjects: true }) as unknown as string[];
  const [s, set] = useSavedState<PlanState>('plan', {
    costs: defaults.map((label, i) => ({ id: i + 1, label, amount: 0 })),
    targetProfit: 100000,
    profitPerDelivered: 1000,
    confirmRate: 60,
    deliveryRate: 75,
    costPerLead: 200,
    workDays: 26,
  });
  const r = planBusiness({ ...s, fixedCosts: s.costs.map((c) => c.amount) });
  const setCost = (id: number, patch: Partial<Cost>) => set({ costs: s.costs.map((c) => (c.id === id ? { ...c, ...patch } : c)) });

  return (
    <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <div className="grid gap-4">
        <Panel title={t('calc.fixedCosts')}>
          <ul className="grid gap-2">
            {s.costs.map((c) => (
              <li key={c.id} className="flex items-center gap-2">
                <Input aria-label={t('calc.costName')} value={c.label} onChange={(e) => setCost(c.id, { label: e.target.value })} className="flex-1" />
                <Input
                  aria-label={`${t('calc.amount')}: ${c.label}`}
                  type="number"
                  min={0}
                  step="any"
                  value={c.amount}
                  onChange={(e) => setCost(c.id, { amount: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-36"
                />
                <Button variant="ghost" size="icon" aria-label={`${t('stockX.delete')}: ${c.label}`} onClick={() => set({ costs: s.costs.filter((x) => x.id !== c.id) })}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => set({ costs: [...s.costs, { id: Math.max(0, ...s.costs.map((c) => c.id)) + 1, label: '', amount: 0 }] })}>
            <Plus /> {t('calc.addCost')}
          </Button>
        </Panel>
        <Panel title={t('calc.simulator')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <NumField label={t('calc.targetProfit')} value={s.targetProfit} onChange={(targetProfit) => set({ targetProfit })} suffix={t('common.dzd')} />
            <NumField label={t('calc.profitPerDelivered')} value={s.profitPerDelivered} onChange={(profitPerDelivered) => set({ profitPerDelivered })} suffix={t('common.dzd')} />
            <NumField label={t('calc.confirmRate')} value={s.confirmRate} onChange={(confirmRate) => set({ confirmRate: Math.min(100, confirmRate) })} suffix="%" />
            <NumField label={t('calc.deliveryRate')} value={s.deliveryRate} onChange={(deliveryRate) => set({ deliveryRate: Math.min(100, deliveryRate) })} suffix="%" />
            <NumField label={t('calc.costPerLead')} value={s.costPerLead} onChange={(costPerLead) => set({ costPerLead })} suffix={t('common.dzd')} />
            <NumField label={t('calc.workDays')} value={s.workDays} onChange={(workDays) => set({ workDays: Math.min(31, workDays) })} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{t('calc.saved')}</p>
        </Panel>
      </div>

      <Panel title={t('calc.results')} className="h-fit xl:sticky xl:top-20">
        {r.deliveredPerMonth === null ? (
          <p className="text-sm text-muted-foreground">{t('calc.needProfit')}</p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Metric label={t('calc.fixedTotal')} value={f.dzd(r.fixedTotal)} />
            <Metric label={t('calc.breakEvenDelivered')} value={f.num(r.breakEvenDelivered)} />
            <Metric big label={t('calc.deliveredPerMonth')} value={f.num(r.deliveredPerMonth)} />
            <Metric label={t('calc.deliveredPerDay')} value={f.num(r.deliveredPerDay, 1)} />
            <Metric label={t('calc.confirmedPerDay')} value={f.num(r.confirmedPerDay, 1)} />
            <Metric label={t('calc.leadsPerDay')} value={f.num(r.leadsPerDay, 1)} />
            <Metric label={t('calc.adBudget')} value={f.dzd(r.adBudgetPerMonth)} />
          </div>
        )}
      </Panel>
    </div>
  );
}
