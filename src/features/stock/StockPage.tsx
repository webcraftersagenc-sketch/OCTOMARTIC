import { Trash2, Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/data/EmptyState';
import { SearchAddBar } from '@/components/data/SearchAddBar';
import { Button } from '@/components/ui/button';

export function StockPage() {
  const { t } = useTranslation();
  return (
    <>
      <SearchAddBar>
        <Button variant="outline" size="sm">
          <Trash2 /> {t('toolbar.multiDelete', { count: 0 })}
        </Button>
        <Button size="sm">
          <Upload /> {t('toolbar.import')}
        </Button>
      </SearchAddBar>
      <EmptyState title={t('stock.empty')} />
    </>
  );
}
