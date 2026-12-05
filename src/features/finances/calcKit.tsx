import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function PeriodSelect({ days, onChange }: { days: 30 | 90; onChange: (d: 30 | 90) => void }) {
  const { t } = useTranslation();
  return (
    <Select aria-label={t('calc.period')} className="h-8 w-auto text-xs" value={days} onChange={(e) => onChange(Number(e.target.value) === 90 ? 90 : 30)}>
      <option value={30}>{t('calc.days30')}</option>
      <option value={90}>{t('calc.days90')}</option>
    </Select>
  );
}

export function NumField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (n: number) => void; suffix?: string }) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="relative">
          <Input
            id={id}
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={Number.isFinite(value) ? value : 0}
            onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
            className={cn(suffix && 'pe-10')}
          />
          {suffix ? <span className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-xs text-muted-foreground">{suffix}</span> : null}
        </div>
      )}
    </Field>
  );
}

export function Metric({ label, value, tone, big }: { label: string; value: string; tone?: 'good' | 'bad'; big?: boolean }) {
  return (
    <div className={cn('rounded-xl border p-3', big && 'col-span-full bg-primary/5')}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn('font-bold tabular-nums', big ? 'text-3xl' : 'text-lg', tone === 'good' && 'text-success', tone === 'bad' && 'text-destructive')}>{value}</p>
    </div>
  );
}

export function Panel({ title, action, children, className }: { title: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader className="flex items-center justify-between gap-2 text-primary">
        <span>{title}</span>
        {action}
      </CardHeader>
      <CardBody>{children}</CardBody>
    </Card>
  );
}
