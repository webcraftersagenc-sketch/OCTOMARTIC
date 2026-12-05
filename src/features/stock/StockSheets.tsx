import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Minus, Plus, Save } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { DEFAULT_LOW_STOCK } from '@shared/stock';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { errorCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Product } from './StockPage';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const ADJUST_REASONS = ['restock', 'return', 'adjust', 'damaged'] as const;

const num = (s: string) => (s.trim() === '' ? 0 : Number(s.replace(',', '.')));

export function ProductSheet({ product, onClose }: { product: Product | 'new' | null; onClose: () => void }) {
  const { t } = useTranslation();
  const key = product === null ? 'closed' : product === 'new' ? 'new' : product._id;
  return (
    <Sheet open={product !== null} onClose={onClose} title={product === 'new' ? t('stockX.add') : t('stockX.edit')}>
      {product !== null ? <ProductForm key={key} product={product === 'new' ? null : product} onDone={onClose} /> : null}
    </Sheet>
  );
}

function ProductForm({ product, onDone }: { product: Product | null; onDone: () => void }) {
  const { t } = useTranslation();
  const create = useMutation(api.stock.create);
  const update = useMutation(api.stock.update);
  const getUploadUrl = useMutation(api.stock.generateImageUploadUrl);
  const [name, setName] = useState(product?.name ?? '');
  const [sku, setSku] = useState(product?.sku ?? '');
  const [category, setCategory] = useState(product?.category ?? '');
  const [quantity, setQuantity] = useState('0');
  const [buyPrice, setBuyPrice] = useState(String(product?.buyPrice ?? ''));
  const [sellPrice, setSellPrice] = useState(String(product?.sellPrice ?? ''));
  const [lowStockAt, setLowStockAt] = useState(String(product?.lowStockAt ?? DEFAULT_LOW_STOCK));
  const [file, setFile] = useState<File | null>(null);
  const [dropImage, setDropImage] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (fileUrl) URL.revokeObjectURL(fileUrl);
  }, [fileUrl]);
  const preview = fileUrl ?? (dropImage ? null : (product?.imageUrl ?? null));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (file && (file.size > MAX_IMAGE_BYTES || !file.type.startsWith('image/'))) {
      setError('image_invalid');
      return;
    }
    setBusy(true);
    try {
      let imageId: Id<'_storage'> | undefined;
      if (file) {
        const res = await fetch(await getUploadUrl(), { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
        if (!res.ok) throw new Error('upload_failed');
        imageId = ((await res.json()) as { storageId: Id<'_storage'> }).storageId;
      }
      const fields = { name, sku: sku || undefined, category: category || undefined, buyPrice: num(buyPrice), sellPrice: num(sellPrice), lowStockAt: num(lowStockAt) };
      if (product) await update({ productId: product._id, ...fields, imageId: imageId ?? (dropImage ? null : undefined) });
      else await create({ ...fields, quantity: num(quantity), imageId });
      onDone();
    } catch (err) {
      setError(errorCode(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="grid gap-3" onSubmit={onSubmit}>
      <Field label={t('stockX.name')}>{(id) => <Input id={id} required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('stockX.sku')} hint={t('stockX.skuHint')}>
          {(id) => <Input id={id} dir="ltr" maxLength={64} value={sku} onChange={(e) => setSku(e.target.value)} />}
        </Field>
        <Field label={t('stockX.category')}>{(id) => <Input id={id} maxLength={60} value={category} onChange={(e) => setCategory(e.target.value)} />}</Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('stockX.buyPrice')}>
          {(id) => <Input id={id} type="number" min={0} step="any" inputMode="decimal" value={buyPrice} onChange={(e) => setBuyPrice(e.target.value)} />}
        </Field>
        <Field label={t('stockX.sellPrice')}>
          {(id) => <Input id={id} type="number" min={0} step="any" inputMode="decimal" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} />}
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {product ? null : (
          <Field label={t('stockX.initialQuantity')}>
            {(id) => <Input id={id} type="number" min={0} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />}
          </Field>
        )}
        <Field label={t('stockX.lowStockAt')}>
          {(id) => <Input id={id} type="number" min={0} step={1} value={lowStockAt} onChange={(e) => setLowStockAt(e.target.value)} />}
        </Field>
      </div>
      <Field label={t('stockX.image')}>
        {(id) => (
          <div className="flex items-center gap-3">
            {preview ? <img src={preview} alt="" className="size-16 rounded-lg object-cover" /> : null}
            <Input
              id={id}
              type="file"
              accept="image/*"
              className="flex-1 file:me-3 file:rounded file:border-0 file:bg-primary/10 file:px-2 file:text-primary"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setDropImage(false);
              }}
            />
            {product?.imageUrl && !dropImage && !file ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => setDropImage(true)}>
                {t('stockX.removeImage')}
              </Button>
            ) : null}
          </div>
        )}
      </Field>
      <ErrorText code={error} />
      <Button type="submit" disabled={busy} className="justify-self-end">
        {t('stockX.save')} <Save />
      </Button>
    </form>
  );
}

export function AdjustSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open={product !== null} onClose={onClose} title={product ? `${t('stockX.adjust')} — ${product.name}` : ''}>
      {product ? <AdjustForm key={product._id} product={product} onDone={onClose} /> : null}
    </Sheet>
  );
}

function AdjustForm({ product, onDone }: { product: Product; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const adjust = useMutation(api.stock.adjust);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [amount, setAmount] = useState('1');
  const [reason, setReason] = useState<(typeof ADJUST_REASONS)[number]>('restock');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const delta = direction * Math.trunc(num(amount));
  const after = product.quantity + delta;

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        setBusy(true);
        try {
          await adjust({ productId: product._id, delta, reason, note: note || undefined });
          onDone();
        } catch (err) {
          setError(errorCode(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        {([1, -1] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={direction === d}
            onClick={() => {
              setDirection(d);
              setReason(d === 1 ? 'restock' : 'damaged');
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border-2 py-3 font-semibold transition-colors',
              direction === d ? (d === 1 ? 'border-success bg-success/10 text-success' : 'border-destructive bg-destructive/10 text-destructive') : 'border-border',
            )}
          >
            {d === 1 ? <Plus className="size-5" /> : <Minus className="size-5" />}
            {d === 1 ? t('stockX.increase') : t('stockX.decrease')}
          </button>
        ))}
      </div>
      <Field label={t('stockX.amount')}>
        {(id) => <Input id={id} type="number" min={1} step={1} required value={amount} onChange={(e) => setAmount(e.target.value)} />}
      </Field>
      <Field label={t('stockX.reason')}>
        {(id) => (
          <Select id={id} value={reason} onChange={(e) => setReason(e.target.value as (typeof ADJUST_REASONS)[number])}>
            {ADJUST_REASONS.map((r) => (
              <option key={r} value={r}>
                {t(`stockX.reasons.${r}`)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label={t('stockX.note')}>{(id) => <Input id={id} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
      <p className="rounded-lg bg-muted px-3 py-2 text-center text-lg tabular-nums" dir="ltr">
        {product.quantity.toLocaleString(i18n.language)} → <span className={cn('font-bold', after < 0 && 'text-destructive')}>{after.toLocaleString(i18n.language)}</span>
      </p>
      <ErrorText code={error} />
      <Button type="submit" disabled={busy || delta === 0 || after < 0} className="justify-self-end">
        {t('stockX.save')} <Save />
      </Button>
    </form>
  );
}

export function HistorySheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open={product !== null} onClose={onClose} title={product ? `${t('stockX.history')} — ${product.name}` : ''}>
      {product ? <HistoryList productId={product._id} /> : null}
    </Sheet>
  );
}

export function HistoryList({ productId }: { productId?: Id<'products'> }) {
  const { t, i18n } = useTranslation();
  const rows = useQuery(api.stock.history, { productId });
  if (rows === undefined) return <PageLoader />;
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{t('stockX.noHistory')}</p>;
  return (
    <ul className="divide-y">
      {rows.map((m) => (
        <li key={m._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <div className="min-w-0">
            <p className="font-medium">
              {m.productName ? `${m.productName} · ` : ''}
              {t(`stockX.reasons.${m.reason}`)}
              {m.orderName ? <span dir="ltr"> {m.orderName}</span> : null}
            </p>
            <p className="text-xs text-muted-foreground">
              {formatDateTime(m._creationTime, i18n.language)}
              {m.actor ? ` · ${t('stockX.by', { name: m.actor })}` : ''}
              {m.note ? ` · ${m.note}` : ''}
            </p>
          </div>
          <div className="shrink-0 text-end tabular-nums" dir="ltr">
            <p className={cn('font-bold', m.delta > 0 ? 'text-success' : 'text-destructive')}>{m.delta > 0 ? `+${m.delta}` : m.delta}</p>
            <p className="text-xs text-muted-foreground">= {m.quantityAfter}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
