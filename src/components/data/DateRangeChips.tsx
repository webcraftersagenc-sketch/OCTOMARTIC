import { CalendarDays } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { DATE_RANGES, type DateRange } from './dateRanges';

export type { DateRange };


export function DateRangeChips({
  value,
  onChange,
  includeAllTime = false,
}: {
  value: DateRange;
  onChange: (r: DateRange) => void;
  includeAllTime?: boolean;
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
      <Chip active={value === 'custom'} onClick={() => onChange('custom')} aria-label={t('toolbar.customRange')}>
        <CalendarDays className="size-4" />
      </Chip>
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
