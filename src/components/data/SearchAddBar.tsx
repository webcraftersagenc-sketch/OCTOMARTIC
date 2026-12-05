import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';

export function SearchAddBar({ onAdd, children }: { onAdd?: () => void; children?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Input type="search" placeholder={t('common.search')} className="h-9 w-44" />
      {children}
      <button
        type="button"
        onClick={onAdd}
        aria-label={t('common.add')}
        className="grid size-10 place-items-center rounded-full bg-primary text-primary-foreground"
      >
        <Plus className="size-6" />
      </button>
    </div>
  );
}
