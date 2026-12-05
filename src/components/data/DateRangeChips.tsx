import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { DATE_RANGES, type CustomRange, type DateRange } from './dateRanges';

export type { CustomRange, DateRange };

export function DateRangeChips({
  value,
  onChange,
  includeAllTime = false,
  custom,
  onCustomChange,
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
  includeAllTime?: boolean;
  /** When given, the calendar chip opens two date fields for a custom range. */
  custom?: CustomRange;
  onCustomChange?: (c: CustomRange) => void;
}) {
  const { t } = useTranslation();
  const chips = DATE_RANGES.filter((r) => r !== 'custom' && (includeAllTime || r !== 'allTime'));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((r) => (
        <Chip key={r} active={value === r} onClick={() => onChange(r)}>
          {t(`toolbar.${r as Exclude<DateRange, 'custom'>}`)}
        </Chip>
      ))}
      {custom && onCustomChange ? (
        <>
          <Chip active={value === 'custom'} onClick={() => onChange('custom')} aria-label={t('toolbar.customRange')} title={t('toolbar.customRange')}>
            <CalendarDays className="size-4" />
          </Chip>
          {value === 'custom' ? (
            <span className="flex flex-wrap items-center gap-1.5 text-sm">
              <label className="flex items-center gap-1">
                <span className="text-muted-foreground">{t('toolbar.from')}</span>
                <Input
                  type="date"
                  dir="ltr"
                  className="h-8 w-40"
                  value={custom.from}
                  max={custom.to || undefined}
                  onChange={(e) => onCustomChange({ ...custom, from: e.target.value })}
                />
              </label>
              <label className="flex items-center gap-1">
                <span className="text-muted-foreground">{t('toolbar.to')}</span>
                <Input
                  type="date"
                  dir="ltr"
                  className="h-8 w-40"
                  value={custom.to}
                  min={custom.from || undefined}
                  onChange={(e) => onCustomChange({ ...custom, to: e.target.value })}
                />
              </label>
            </span>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export function Chip({
  active = false,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-md border border-primary/40 px-2.5 text-sm transition-colors [&_svg]:size-4',
        active ? 'bg-primary text-primary-foreground' : 'bg-background hover:bg-primary/5',
        className,
      )}
      {...props}
    />
  );
}
