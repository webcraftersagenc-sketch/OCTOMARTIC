import { useState } from 'react';
import { useMutation } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { ErrorText } from '@/components/data/ErrorText';
import { WilayaSelect } from '@/components/data/WilayaSelect';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { errorCode } from '@/lib/errors';
import { formatDzd } from '@/lib/format';

const EMPTY = {
  customerName: '',
  phone: '',
  wilayaCode: 16,
  communeName: '',
  addressLine: '',
  deliveryType: 'home' as 'home' | 'stopdesk',
  product: '',
  quantity: 1,
  unitPrice: 0,
  shippingFee: 0,
  note: '',
};

export function NewOrderDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: Id<'orders'>) => void }) {
  const { t, i18n } = useTranslation();
  const createManual = useMutation(api.orders.mutations.createManual);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Sheet open={open} onClose={onClose} title={t('ordersX.newOrder')}>
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          try {
            const id = await createManual({
              ...form,
              communeName: form.communeName || undefined,
              note: form.note || undefined,
            });
            setForm(EMPTY);
            onCreated(id);
          } catch (err) {
            setError(errorCode(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label={t('ordersX.customerName')}>{(id) => <Input id={id} required value={form.customerName} onChange={(e) => set('customerName', e.target.value)} />}</Field>
        <Field label={t('orders.phone')}>{(id) => <Input id={id} required dir="ltr" inputMode="tel" placeholder="0550 12 34 56" value={form.phone} onChange={(e) => set('phone', e.target.value)} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('orders.wilaya')}>{(id) => <WilayaSelect id={id} value={form.wilayaCode} onChange={(c) => set('wilayaCode', c ?? form.wilayaCode)} />}</Field>
          <Field label={t('orders.commune')}>{(id) => <Input id={id} value={form.communeName} onChange={(e) => set('communeName', e.target.value)} />}</Field>
        </div>
        <Field label={t('orders.address')}>{(id) => <Input id={id} required value={form.addressLine} onChange={(e) => set('addressLine', e.target.value)} />}</Field>
        <Field label={t('orders.deliveryType')}>
          {(id) => (
            <Select id={id} value={form.deliveryType} onChange={(e) => set('deliveryType', e.target.value === 'stopdesk' ? 'stopdesk' : 'home')}>
              <option value="home">{t('statuses.delivery.home')}</option>
              <option value="stopdesk">{t('statuses.delivery.stopdesk')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('ordersX.product')}>{(id) => <Input id={id} required value={form.product} onChange={(e) => set('product', e.target.value)} />}</Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label={t('call.qty')}>{(id) => <Input id={id} type="number" min={1} value={form.quantity} onChange={(e) => set('quantity', Number(e.target.value) || 1)} />}</Field>
          <Field label={t('ordersX.unitPrice')}>{(id) => <Input id={id} type="number" min={0} value={form.unitPrice} onChange={(e) => set('unitPrice', Number(e.target.value) || 0)} />}</Field>
          <Field label={t('call.shippingFee')}>{(id) => <Input id={id} type="number" min={0} value={form.shippingFee} onChange={(e) => set('shippingFee', Number(e.target.value) || 0)} />}</Field>
        </div>
        <Field label={t('call.note')}>{(id) => <Input id={id} value={form.note} onChange={(e) => set('note', e.target.value)} />}</Field>
        <p className="text-end text-sm">
          {t('orders.total')}: <b>{formatDzd(form.quantity * form.unitPrice + form.shippingFee, i18n.language)}</b>
        </p>
        <ErrorText code={error} />
        <Button type="submit" disabled={busy}>
          {t('ordersX.create')}
        </Button>
      </form>
    </Sheet>
  );
}
