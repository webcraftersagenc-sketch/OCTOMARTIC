import { FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { headerColumns } from '@/components/data/columns';
import { DataTable } from '@/components/data/DataTable';
import { Chip } from '@/components/data/DateRangeChips';
import { TableToolbar } from '@/components/data/TableToolbar';

export function OrdersPage() {
  const { t } = useTranslation();
  const columns = headerColumns<{ id: string }>([
    t('orders.fullName'),
    t('orders.phone'),
    t('orders.check'),
    t('common.status'),
    t('orders.address'),
    t('orders.carrier'),
    t('orders.deliveryType'),
    t('orders.wilaya'),
    t('orders.commune'),
    t('orders.product'),
    t('orders.productPrice'),
    t('orders.total'),
    t('orders.otherColumns'),
    t('common.actions'),
  ]);
  return (
    <>
      <TableToolbar
        onAdd={() => undefined}
        extra={
          <Chip>
            {t('toolbar.sendingReport')} <FileText className="text-primary" />
          </Chip>
        }
      />
      <DataTable columns={columns} rows={[]} empty={t('orders.empty')} selectable />
    </>
  );
}
