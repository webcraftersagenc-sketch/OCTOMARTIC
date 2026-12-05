import { useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { calculateProfit, EMPTY_PROFIT_INPUT, type CostBasis, type ProfitInput } from '@shared/profit';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import type { Messages } from '@/i18n/locales/ar';
import { cn } from '@/lib/utils';

type NumericKey = {
  [K in keyof ProfitInput]: ProfitInput[K] extends number ? K : never;
}[keyof ProfitInput];
type FinanceKey = keyof Messages['finances'];

const FIELDS: readonly { key: NumericKey; label: FinanceKey }[] = [
  { key: 'sellingPrice', label: 'sellingPrice' },
  { key: 'purchasePrice', label: 'purchasePrice' },
  { key: 'deliveredUnits', label: 'deliveredUnits' },
  { key: 'confirmedOrders', label: 'confirmedOrders' },
  { key: 'deliveredOrders', label: 'deliveredOrders' },
  { key: 'returnedOrders', label: 'returnedOrders' },
  { key: 'deliveryExpenses', label: 'deliveryExpenses' },
  { key: 'returnFeePerOrder', label: 'returnFee' },
  { key: 'adsCostUsd', label: 'adsUsd' },
  { key: 'usdToDzd', label: 'usdRate' },
  { key: 'adsCostDzd', label: 'adsDzd' },
  { key: 'influencerCost', label: 'influencer' },
  { key: 'trackingCost', label: 'trackingCost' },
];

interface OtherCost {
  id: number;
  label: string;
  amount: number;
}

export function ProfitCalculator() {
  const { t, i18n } = useTranslation();
  const [input, setInput] = useState<ProfitInput>(EMPTY_PROFIT_INPUT);
  const [others, setOthers] = useState<OtherCost[]>([{ id: 1, label: '', amount: 0 }]);

  const result = useMemo(() => calculateProfit({ ...input, otherCosts: others.map((o) => o.amount) }), [input, others]);
  const fmt = (n: number | null, suffix = ` ${t('common.dzd')}`) =>
    n === null ? '—' : `${n.toLocaleString(i18n.language, { maximumFractionDigits: 2 })}${suffix}`;
  const setNum = (key: NumericKey, value: string) => setInput((p) => ({ ...p, [key]: Number(value) || 0 }));

  return (
    <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <Card>
        <CardHeader>{t('finances.inputs')}</CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <Field key={f.key} label={t(`finances.${f.label}`)}>
              {(id) => (
                <Input id={id} type="number" inputMode="decimal" min={0} step="any" onChange={(e) => setNum(f.key, e.target.value)} />
              )}
            </Field>
          ))}
          <BasisField
            label={t('finances.confirmationCost')}
            basis={input.confirmationBasis}
            onBasis={(b) => setInput((p) => ({ ...p, confirmationBasis: b }))}
            onValue={(v) => setNum('confirmationCost', v)}
          />
          <BasisField
            label={t('finances.packagingCost')}
            basis={input.packagingBasis}
            onBasis={(b) => setInput((p) => ({ ...p, packagingBasis: b }))}
            onValue={(v) => setNum('packagingCost', v)}
          />
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium">{t('finances.otherCosts')}</legend>
            <div className="grid gap-2">
              {others.map((o) => (
                <div key={o.id} className="flex gap-2">
                  <Input
                    placeholder={t('finances.otherCostLabel')}
                    value={o.label}
                    onChange={(e) => setOthers((list) => list.map((x) => (x.id === o.id ? { ...x, label: e.target.value } : x)))}
                  />
                  <Input
                    type="number"
                    min={0}
                    step="any"
                    className="w-36"
                    onChange={(e) =>
                      setOthers((list) => list.map((x) => (x.id === o.id ? { ...x, amount: Number(e.target.value) || 0 } : x)))
                    }
                  />
                  <button
                    type="button"
                    aria-label="remove"
                    onClick={() => setOthers((list) => list.filter((x) => x.id !== o.id))}
                    className="grid size-10 shrink-0 place-items-center rounded-md bg-destructive text-white"
                  >
                    <Minus className="size-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setOthers((list) => [...list, { id: Date.now(), label: '', amount: 0 }])}
                className="grid h-8 place-items-center rounded-md bg-primary text-primary-foreground"
                aria-label={t('common.add')}
              >
                <Plus className="size-4" />
              </button>
            </div>
          </fieldset>
        </CardBody>
      </Card>

      <Card className="self-start">
        <CardHeader>{t('finances.results')}</CardHeader>
        <CardBody>
          <dl className="divide-y text-sm">
            <Row label={t('finances.totalIncome')} value={fmt(result.totalIncome)} />
            <Row label={t('finances.totalExpenses')} value={fmt(result.totalExpenses)} />
            <Row label={t('finances.adsPerConfirmed')} value={fmt(result.adsPerConfirmedOrder)} />
            <Row label={t('finances.adsPerDelivered')} value={fmt(result.adsPerDeliveredOrder)} />
            <Row label={t('finances.totalProfit')} value={fmt(result.profit)} strong negative={result.profit < 0} />
            <Row label={t('finances.profitPerUnit')} value={fmt(result.profitPerUnit)} />
            <Row label={t('finances.roi')} value={fmt(result.roiPercent, '%')} />
          </dl>
          <p className="mt-4 rounded-md bg-muted px-3 py-2 text-xs">{t('finances.remark')}</p>
        </CardBody>
      </Card>
    </div>
  );
}

function Row({ label, value, strong = false, negative = false }: { label: string; value: string; strong?: boolean; negative?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className={cn(strong && 'font-semibold')}>{label}</dt>
      <dd
        className={cn(
          'rounded-md px-2 py-0.5 font-semibold tabular-nums',
          negative ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary',
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function BasisField({
  label,
  basis,
  onBasis,
  onValue,
}: {
  label: string;
  basis: CostBasis;
  onBasis: (b: CostBasis) => void;
  onValue: (v: string) => void;
}) {
  const { t } = useTranslation();
  const options: readonly { key: CostBasis; label: string }[] = [
    { key: 'per_confirmed', label: t('finances.perConfirmed') },
    { key: 'per_delivered', label: t('finances.perDelivered') },
  ];
  return (
    <Field label={label}>
      {(id) => (
        <>
          <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 text-xs">
            {options.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={basis === o.key}
                onClick={() => onBasis(o.key)}
                className={cn('rounded py-1', basis === o.key ? 'bg-primary text-primary-foreground' : 'hover:bg-background')}
              >
                {o.label}
              </button>
            ))}
          </div>
          <Input id={id} type="number" min={0} step="any" onChange={(e) => onValue(e.target.value)} />
        </>
      )}
    </Field>
  );
}
