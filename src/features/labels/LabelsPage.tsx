import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { wilayaName } from '@shared/wilayas';
import { Barcode } from '@/components/data/Barcode';
import { EmptyState } from '@/components/data/EmptyState';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import { carrierName, formatDzd } from '@/lib/format';
import { cn } from '@/lib/utils';

type Data = FunctionReturnType<typeof api.labels.forPrint>;
type LabelOrder = Data['orders'][number];
type Format = 'a6' | 'a4';

/** +213661223344 -> 0661 22 33 44 (how drivers dial it). */
function localPhone(p: string): string {
  const m = /^\+213(\d{9})$/.exec(p);
  if (!m?.[1]) return p;
  const d = '0' + m[1];
  return `${d.slice(0, 4)} ${d.slice(4, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
}

const PAGE_CSS: Record<Format, string> = {
  a6: '@page { size: 100mm 150mm; margin: 0 }',
  a4: '@page { size: A4; margin: 5mm }',
};

/** One 100×150 mm label. Bilingual place names so any driver can read it. */
function Label({ o, storeName }: { o: LabelOrder; storeName: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const code = o.trackingId ?? o.name;
  return (
    <article className="label flex h-[150mm] w-[100mm] flex-col gap-[2.5mm] overflow-hidden border border-black bg-white p-[4mm] text-[11px] leading-snug text-black">
      <header className="flex items-center justify-between border-b border-black pb-[2mm]">
        <div>
          <p className="text-[9px] uppercase">{t('labels.from')}</p>
          <p className="text-[13px] font-bold">{storeName}</p>
        </div>
        <div className="text-end">
          <p className="text-[13px] font-bold">{o.carrier ? carrierName(o.carrier) : ''}</p>
          <p className="rounded bg-black px-1.5 text-[11px] font-bold text-white uppercase">{t(`statuses.delivery.${o.deliveryType}`)}</p>
        </div>
      </header>

      <div className="flex flex-col items-center">
        <Barcode value={code} height={58} className="w-full" />
        <p className="font-mono text-[13px] font-bold tracking-wider" dir="ltr">
          {code}
        </p>
        <p className="text-[9px]">{o.trackingId ? t('labels.tracking') : t('labels.noTracking')}</p>
      </div>

      <section className="rounded border-2 border-black p-[2.5mm]">
        <p className="text-[9px] uppercase">{t('labels.to')}</p>
        <p className="text-[16px] leading-tight font-bold">{o.customerName}</p>
        <p className="text-[16px] font-bold tabular-nums" dir="ltr">
          {localPhone(o.phone)}
        </p>
        {o.wilayaCode ? (
          <p className="mt-1 text-[14px] font-bold">
            {String(o.wilayaCode).padStart(2, '0')} · {wilayaName(o.wilayaCode, 'fr')} · {wilayaName(o.wilayaCode, 'ar')}
          </p>
        ) : null}
        {o.communeName ? <p className="text-[12px] font-semibold">{o.communeName}</p> : null}
        <p className="text-[11px]">{o.address}</p>
      </section>

      <section className="min-h-0 flex-1 overflow-hidden">
        <p className="text-[9px] uppercase">{t('labels.products')}</p>
        <ul className="text-[11px]">
          {o.items.slice(0, 5).map((i, idx) => (
            <li key={idx} className="truncate">
              <b>{i.quantity}×</b> {i.title}
              {i.variant ? ` (${i.variant})` : ''}
            </li>
          ))}
          {o.items.length > 5 ? <li>+{o.items.length - 5}</li> : null}
        </ul>
        {o.note ? (
          <p className="mt-1 line-clamp-2 text-[10px]">
            <b>{t('labels.note')}:</b> {o.note}
          </p>
        ) : null}
      </section>

      <footer className="flex items-end justify-between gap-2 border-t border-black pt-[2mm]">
        <div>
          <p className="text-[9px] uppercase">{t('labels.order')}</p>
          <Barcode value={o.name} height={26} className="w-[38mm]" />
          <p className="font-mono text-[10px]" dir="ltr">
            {o.name} · {new Date(o._creationTime).toLocaleDateString('fr-DZ')}
          </p>
        </div>
        <div className="rounded bg-black px-[3mm] py-[1.5mm] text-end text-white">
          <p className="text-[9px] uppercase">{t('labels.cod')}</p>
          <p className="text-[18px] font-extrabold tabular-nums" dir="ltr">
            {formatDzd(o.total, lang === 'ar' ? 'ar' : 'fr')}
          </p>
        </div>
      </footer>
    </article>
  );
}

export function LabelsPage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const idsParam = params.get('ids');
  const orderIds = useMemo(() => (idsParam ? (idsParam.split(',').filter(Boolean).slice(0, 200) as Id<'orders'>[]) : undefined), [idsParam]);
  const data = useQuery(api.labels.forPrint, { orderIds });
  const markPrinted = useMutation(api.labels.markPrinted);
  const [format, setFormat] = useState<Format>(() => (localStorage.getItem('labelFormat') === 'a4' ? 'a4' : 'a6'));
  const [hidePrinted, setHidePrinted] = useState(false);
  const [unselected, setUnselected] = useState<Set<string>>(new Set());

  if (data === undefined) return <PageLoader />;
  const shown = data.orders.filter((o) => !(hidePrinted && o.labelPrintedAt));
  const chosen = shown.filter((o) => !unselected.has(o._id));
  const allChosen = chosen.length === shown.length && shown.length > 0;

  const print = async () => {
    if (chosen.length === 0) return;
    window.print();
    await markPrinted({ orderIds: chosen.map((o) => o._id) });
  };

  return (
    <div className="grid gap-4">
      <Card>
        <CardBody className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold text-primary">{t('labels.title')}</h1>
            <p className="text-sm text-muted-foreground">{t('labels.intro')}</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            {t('labels.format')}
            <Select
              className="h-9 w-auto"
              value={format}
              onChange={(e) => {
                const f = e.target.value as Format;
                setFormat(f);
                localStorage.setItem('labelFormat', f);
              }}
            >
              <option value="a6">{t('labels.formats.a6')}</option>
              <option value="a4">{t('labels.formats.a4')}</option>
            </Select>
          </label>
          {orderIds ? null : (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-primary" checked={hidePrinted} onChange={(e) => setHidePrinted(e.target.checked)} />
              {t('labels.hidePrinted')}
            </label>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={allChosen}
              onChange={() => setUnselected(allChosen ? new Set(shown.map((o) => o._id)) : new Set())}
            />
            {t('labels.selectAll')}
          </label>
          <Button onClick={print} disabled={chosen.length === 0}>
            <Printer /> {t('labels.print', { count: chosen.length })}
          </Button>
        </CardBody>
      </Card>

      {shown.length === 0 ? (
        <EmptyState title={t('labels.empty')} />
      ) : (
        <div className="flex flex-wrap justify-center gap-4">
          {shown.map((o) => {
            const on = !unselected.has(o._id);
            return (
              <div key={o._id} className={cn('flex flex-col gap-1 rounded-lg p-1 transition', on ? 'ring-2 ring-primary' : 'opacity-50')}>
                <label className="flex items-center gap-2 px-1 text-xs">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    aria-label={t('labels.select', { name: o.name })}
                    checked={on}
                    onChange={() =>
                      setUnselected((s) => {
                        const n = new Set(s);
                        if (n.has(o._id)) n.delete(o._id);
                        else n.add(o._id);
                        return n;
                      })
                    }
                  />
                  <span className="font-mono" dir="ltr">{o.name}</span>
                  {o.labelPrintedAt ? (
                    <span className="rounded bg-success/15 px-1.5 text-success">{t('labels.printed', { date: new Date(o.labelPrintedAt).toLocaleDateString(i18n.language) })}</span>
                  ) : null}
                </label>
                <div className="origin-top scale-[0.8] max-sm:scale-[0.75] [margin-bottom:-30mm]">
                  <Label o={o} storeName={data.storeName} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {createPortal(
        <div className="print-root" dir={i18n.dir()}>
          <style>{PAGE_CSS[format]}</style>
          <div className={cn(format === 'a4' ? 'print-a4 grid grid-cols-2 justify-items-center gap-[2mm]' : 'print-a6')}>
            {chosen.map((o) => (
              <div key={o._id} className="print-page">
                <Label o={o} storeName={data.storeName} />
              </div>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
