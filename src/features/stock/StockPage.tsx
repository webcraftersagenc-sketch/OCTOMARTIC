import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, FileDown, History, Minus, Package, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { CSV_TEMPLATE, parseProductsCsv, productsToCsv, type StockLevel } from '@shared/stock';
import { EmptyState } from '@/components/data/EmptyState';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { errorCode } from '@/lib/errors';
import { formatDzd } from '@/lib/format';
import { cn } from '@/lib/utils';
import { AdjustSheet, HistoryList, HistorySheet, ProductSheet } from './StockSheets';

export type Product = FunctionReturnType<typeof api.stock.list>[number];

const LEVEL_CLASS: Record<StockLevel, string> = {
  ok: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  low: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  out: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
};
const SORTS = ['recent', 'name', 'qtyAsc', 'qtyDesc'] as const;
type Sort = (typeof SORTS)[number];

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'warn' | 'bad' }) {
  return (
    <Card>
      <CardBody className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={cn('text-2xl font-bold', tone === 'warn' && 'text-amber-600', tone === 'bad' && 'text-destructive')}>{value}</p>
      </CardBody>
    </Card>
  );
}

export function StockPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const me = useMe();
  const canEdit = me?.role === 'owner' || me?.role === 'manager';
  const products = useQuery(api.stock.list);
  const removeMany = useMutation(api.stock.remove);
  const importRows = useMutation(api.stock.importRows);
  const fileRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState<StockLevel | ''>('');
  const [sort, setSort] = useState<Sort>('recent');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Product | 'new' | null>(null);
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [historyOf, setHistoryOf] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const categories = useMemo(() => [...new Set((products ?? []).map((p) => p.category).filter((c): c is string => Boolean(c)))].sort(), [products]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = (products ?? []).filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)) &&
        (!category || p.category === category) &&
        (!level || p.level === level),
    );
    const cmp: Record<Sort, (a: Product, b: Product) => number> = {
      recent: (a, b) => b._creationTime - a._creationTime,
      name: (a, b) => a.name.localeCompare(b.name, lang),
      qtyAsc: (a, b) => a.quantity - b.quantity,
      qtyDesc: (a, b) => b.quantity - a.quantity,
    };
    return rows.sort(cmp[sort]);
  }, [products, search, category, level, sort, lang]);

  if (products === undefined) return <PageLoader />;

  const lowCount = products.filter((p) => p.level === 'low').length;
  const outCount = products.filter((p) => p.level === 'out').length;
  const units = products.reduce((s, p) => s + p.quantity, 0);
  const value = products.reduce((s, p) => s + p.quantity * p.buyPrice, 0);
  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.has(p._id));

  const onImport = async (file: File) => {
    setError(null);
    setNotice(null);
    const { rows, skipped } = parseProductsCsv(await file.text());
    if (rows.length === 0) {
      setNotice(t('stockX.importEmpty'));
      return;
    }
    try {
      const res = await importRows({ rows });
      setNotice(
        t('stockX.importDone', res) + (skipped.length ? ` ${t('stockX.importSkipped', { lines: skipped.slice(0, 20).join(', ') })}` : ''),
      );
    } catch (e) {
      setError(errorCode(e));
    }
  };

  const onDelete = async () => {
    const ids = [...selected];
    if (ids.length === 0 || !window.confirm(t('stockX.confirmDelete', { count: ids.length }))) return;
    try {
      await removeMany({ productIds: ids as Product['_id'][] });
      setSelected(new Set());
    } catch (e) {
      setError(errorCode(e));
    }
  };

  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label={t('stockX.products')} value={products.length.toLocaleString(lang)} />
        <Stat label={t('stockX.units')} value={units.toLocaleString(lang)} />
        <Stat label={t('stockX.value')} value={formatDzd(value, lang)} />
        <Stat label={t('stockX.low')} value={lowCount.toLocaleString(lang)} tone={lowCount ? 'warn' : undefined} />
        <Stat label={t('stockX.out')} value={outCount.toLocaleString(lang)} tone={outCount ? 'bad' : undefined} />
      </div>

      {lowCount + outCount > 0 ? (
        <button
          type="button"
          onClick={() => setLevel(outCount ? 'out' : 'low')}
          className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-start text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <AlertTriangle className="size-5 shrink-0" />
          {t('stockX.alertBanner', { low: lowCount, out: outCount })}
        </button>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" aria-label={t('common.search')} placeholder={t('common.search')} className="h-9 w-48" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select aria-label={t('stockX.category')} className="h-9 w-auto" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">{t('stockX.allCategories')}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select aria-label={t('stockX.quantity')} className="h-9 w-auto" value={level} onChange={(e) => setLevel(e.target.value as StockLevel | '')}>
          <option value="">{t('stockX.allLevels')}</option>
          {(['ok', 'low', 'out'] as const).map((l) => (
            <option key={l} value={l}>
              {t(`stockX.levels.${l}`)}
            </option>
          ))}
        </Select>
        <Select aria-label={t('stockX.sortBy')} className="h-9 w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
          {SORTS.map((s) => (
            <option key={s} value={s}>
              {t(`stockX.sort.${s}`)}
            </option>
          ))}
        </Select>
        <div className="ms-auto flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => download('products.csv', productsToCsv(products.map((p) => ({ ...p, sku: p.sku ?? undefined, category: p.category ?? undefined }))))}>
            <FileDown /> {t('stockX.export')}
          </Button>
          {canEdit ? (
            <>
              <Button variant="outline" size="sm" onClick={() => download('products-template.csv', CSV_TEMPLATE)}>
                <Download /> {t('stockX.template')}
              </Button>
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Upload /> {t('stockX.import')}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void onImport(f);
                }}
              />
              <Button variant="destructive" size="sm" disabled={selected.size === 0} onClick={onDelete}>
                <Trash2 /> {t('stockX.deleteSelected', { count: selected.size })}
              </Button>
              <Button size="sm" onClick={() => setEditing('new')}>
                <Plus /> {t('stockX.add')}
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {canEdit ? null : <p className="text-sm text-muted-foreground">{t('stockX.viewOnly')}</p>}
      <ErrorText code={error} />
      {notice ? <p className="rounded-md bg-primary/10 px-3 py-2 text-sm text-primary">{notice}</p> : null}

      {products.length === 0 ? (
        <EmptyState
          title={t('stock.empty')}
          action={
            canEdit ? (
              <Button onClick={() => setEditing('new')}>
                <Plus /> {t('stockX.add')}
              </Button>
            ) : undefined
          }
        />
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">{t('stockX.noResults')}</p>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr className="[&>th]:px-3 [&>th]:py-2.5 [&>th]:text-start [&>th]:font-medium">
                {canEdit ? (
                  <th className="w-8">
                    <input
                      type="checkbox"
                      aria-label={t('stockX.selectAll')}
                      checked={allVisibleSelected}
                      onChange={() => setSelected(allVisibleSelected ? new Set() : new Set(visible.map((p) => p._id)))}
                    />
                  </th>
                ) : null}
                <th>{t('stockX.name')}</th>
                <th>{t('stockX.category')}</th>
                <th>{t('stockX.quantity')}</th>
                <th>{t('stockX.buyPrice')}</th>
                <th>{t('stockX.sellPrice')}</th>
                <th className="!text-end">{t('stockX.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((p) => (
                <tr key={p._id} className="[&>td]:px-3 [&>td]:py-2.5">
                  {canEdit ? (
                    <td>
                      <input
                        type="checkbox"
                        aria-label={t('stockX.select', { name: p.name })}
                        checked={selected.has(p._id)}
                        onChange={() =>
                          setSelected((s) => {
                            const n = new Set(s);
                            if (n.has(p._id)) n.delete(p._id);
                            else n.add(p._id);
                            return n;
                          })
                        }
                      />
                    </td>
                  ) : null}
                  <td>
                    <div className="flex items-center gap-3">
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt="" className="size-10 shrink-0 rounded-md object-cover" />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                          <Package className="size-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">{p.name}</p>
                        {p.sku ? (
                          <p className="font-mono text-xs text-muted-foreground" dir="ltr">
                            {p.sku}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="text-muted-foreground">{p.category ?? '—'}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="min-w-8 text-base font-semibold tabular-nums">{p.quantity.toLocaleString(lang)}</span>
                      <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', LEVEL_CLASS[p.level])}>{t(`stockX.levels.${p.level}`)}</span>
                    </div>
                  </td>
                  <td className="tabular-nums">{formatDzd(p.buyPrice, lang)}</td>
                  <td className="tabular-nums">{formatDzd(p.sellPrice, lang)}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {canEdit ? (
                        <>
                          <Button variant="ghost" size="icon" aria-label={`${t('stockX.adjust')}: ${p.name}`} onClick={() => setAdjusting(p)}>
                            <Plus className="text-success" />
                            <Minus className="-ms-2 text-destructive" />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label={`${t('stockX.edit')}: ${p.name}`} onClick={() => setEditing(p)}>
                            <Pencil />
                          </Button>
                        </>
                      ) : null}
                      <Button variant="ghost" size="icon" aria-label={`${t('stockX.history')}: ${p.name}`} onClick={() => setHistoryOf(p)}>
                        <History />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {products.length > 0 ? (
        <Card>
          <CardHeader className="text-primary">{t('stockX.recent')}</CardHeader>
          <CardBody>
            <HistoryList />
          </CardBody>
        </Card>
      ) : null}

      <ProductSheet product={editing} onClose={() => setEditing(null)} />
      <AdjustSheet product={adjusting} onClose={() => setAdjusting(null)} />
      <HistorySheet product={historyOf} onClose={() => setHistoryOf(null)} />
    </div>
  );
}
