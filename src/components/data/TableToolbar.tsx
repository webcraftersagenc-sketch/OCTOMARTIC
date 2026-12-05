import { useState, type ReactNode } from 'react';
import { Columns3, Info, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import { Chip, DateRangeChips, type DateRange } from './DateRangeChips';

export function TableToolbar({
  selectedCount = 0,
  onAdd,
  extra,
}: {
  selectedCount?: number;
  onAdd?: () => void;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  const [range, setRange] = useState<DateRange>('today');
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Input type="search" placeholder={t('common.search')} className="h-8 w-40" />
      <span title={t('toolbar.info')} className="grid size-5 place-items-center rounded-full bg-sidebar text-white">
        <Info className="size-3" />
      </span>
      {onAdd ? (
        <button
          type="button"
          onClick={onAdd}
          aria-label={t('common.add')}
          className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground"
        >
          <Plus className="size-5" />
        </button>
      ) : null}
      <Chip>{t('toolbar.multiTask', { count: selectedCount })}</Chip>
      <DateRangeChips value={range} onChange={setRange} />
      <Chip>
        <Columns3 /> {t('toolbar.columns')}
      </Chip>
      <button
        type="button"
        aria-label={t('toolbar.refresh')}
        className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground"
      >
        <RefreshCw className="size-4" />
      </button>
      <Chip>
        {t('toolbar.trash')} <Trash2 className="text-destructive" />
      </Chip>
      {extra}
    </div>
  );
}
