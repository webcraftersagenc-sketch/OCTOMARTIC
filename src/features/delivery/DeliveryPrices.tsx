import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useAction, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { cheapestByWilaya, canFetchFees } from '@shared/carriers/fees';
import { getCarrier } from '@shared/carriers/registry';
import { rate } from '@shared/finance';
import { ErrorText } from '@/components/data/ErrorText';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { carrierName, formatDateTime, formatDzd, wilayaLabel } from '@/lib/format';
import { errorCode } from '@/lib/errors';
import { cn } from '@/lib/utils';

type DeliveryType = 'home' | 'stopdesk';

function useDzd() {
  const { i18n } = useTranslation();
  return (n: number | null | undefined) => (n === null || n === undefined ? '—' : formatDzd(n, i18n.language));
}

/** Connected carriers whose API can give prices, with their saved price list (if any). */
function usePriceLists() {
  const accounts = useQuery(api.carrierAccounts.list);
  const lists = useQuery(api.carrierFees.list);
  return useMemo(() => {
    if (!accounts || !lists) return undefined;
    const byCarrier = new Map(lists.map((l) => [l.carrier, l]));
    const seen = new Set<string>();
    return accounts
      .filter((a) => {
        const c = getCarrier(a.carrier);
        if (!c || !canFetchFees(c.info.platform) || seen.has(a.carrier)) return false;
        seen.add(a.carrier);
        return true;
      })
      .map((a) => ({ carrier: a.carrier, list: byCarrier.get(a.carrier) ?? null }));
  }, [accounts, lists]);
}

function RefreshButton({ carrier }: { carrier: string }) {
  const { t } = useTranslation();
  const refresh = useAction(api.carrierFees.refresh);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await refresh({ carrier });
            if (!res.ok) setError(res.error);
          } catch (e) {
            setError(errorCode(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <RefreshCw className={cn(busy && 'animate-spin')} /> {busy ? t('prices.refreshing') : t('prices.refresh')}
      </Button>
      <ErrorText code={error} />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border bg-background p-8 text-center text-sm text-muted-foreground">{text}</p>;
}

function WilayaSearch({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const { t } = useTranslation();
  return <Input type="search" placeholder={t('prices.search')} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-56" />;
}

function matches(code: number, q: string, lang: string): boolean {
  const s = q.trim().toLowerCase();
  return !s || wilayaLabel(code, lang).toLowerCase().includes(s);
}

/** Tab "announced prices": each carrier's price list, as its API gives it. */
export function AnnouncedPrices() {
  const { t, i18n } = useTranslation();
  const dzd = useDzd();
  const lists = usePriceLists();
  const [search, setSearch] = useState('');
  if (lists === undefined) return <Empty text="…" />;
  if (lists.length === 0) return <Empty text={t('prices.noCarriers')} />;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t('prices.announcedHint')}</p>
        <WilayaSearch value={search} onChange={setSearch} />
      </div>
      {lists.map(({ carrier, list }) => (
        <Card key={carrier}>
          <CardHeader className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-primary">{carrierName(carrier)}</p>
              {list && list.fees.length > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {t('prices.updatedAt')}: {formatDateTime(list.fetchedAt, i18n.language)}
                </p>
              ) : null}
            </div>
            <RefreshButton carrier={carrier} />
          </CardHeader>
          <CardBody>
            {list?.lastError ? <ErrorText code={list.lastError} /> : null}
            {!list || list.fees.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('prices.notYet')}</p>
            ) : (
              <div className="max-h-[28rem] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-background text-xs text-muted-foreground">
                    <tr className="[&>th]:py-2 [&>th]:text-start">
                      <th>{t('prices.wilaya')}</th>
                      <th>{t('prices.home')}</th>
                      <th>{t('prices.stopdesk')}</th>
                      <th>{t('prices.returnFee')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {list.fees
                      .filter((f) => matches(f.wilayaCode, search, i18n.language))
                      .map((f) => (
                        <tr key={f.wilayaCode} className="tabular-nums [&>td]:py-1.5">
                          <td>{wilayaLabel(f.wilayaCode, i18n.language)}</td>
                          <td className="font-medium">{dzd(f.home)}</td>
                          <td>{dzd(f.stopdesk)}</td>
                          <td className="text-muted-foreground">{dzd(f.returnFee)}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      ))}
    </div>
  );
}

/** Tab "wilaya ⇄ carrier": every carrier side by side for each wilaya, cheapest highlighted, with real delivery rates. */
export function WilayaCompany() {
  const { t, i18n } = useTranslation();
  const dzd = useDzd();
  const lists = usePriceLists();
  const real = useQuery(api.carrierFees.real);
  const [type, setType] = useState<DeliveryType>('home');
  const [search, setSearch] = useState('');

  const priced = useMemo(() => (lists ?? []).flatMap(({ carrier, list }) => (list && list.fees.length > 0 ? [{ carrier, fees: list.fees }] : [])), [lists]);
  const best = useMemo(() => cheapestByWilaya(priced, type), [priced, type]);
  const perf = useMemo(() => {
    const m = new Map<string, { delivered: number; returned: number }>();
    for (const r of real?.rows ?? []) {
      const key = `${r.carrier}|${r.wilayaCode}`;
      const cur = m.get(key) ?? { delivered: 0, returned: 0 };
      cur.delivered += r.delivered;
      cur.returned += r.returned;
      m.set(key, cur);
    }
    return m;
  }, [real]);

  if (lists === undefined) return <Empty text="…" />;
  if (priced.length === 0) return <Empty text={t('prices.noCarriers')} />;
  const codes = [...new Set(priced.flatMap((p) => p.fees.map((f) => f.wilayaCode)))].sort((a, b) => a - b).filter((c) => matches(c, search, i18n.language));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={t('prices.type')} value={type} onChange={(e) => setType(e.target.value === 'stopdesk' ? 'stopdesk' : 'home')} className="h-9 w-44">
          <option value="home">{t('prices.home')}</option>
          <option value="stopdesk">{t('prices.stopdesk')}</option>
        </Select>
        <WilayaSearch value={search} onChange={setSearch} />
        <p className="text-xs text-muted-foreground">{t('prices.compareHint')}</p>
      </div>
      <div className="overflow-x-auto rounded-2xl border bg-background">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start">
              <th>{t('prices.wilaya')}</th>
              {priced.map((p) => (
                <th key={p.carrier}>{carrierName(p.carrier)}</th>
              ))}
              <th>{t('prices.cheapest')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {codes.map((code) => {
              const win = best.get(code);
              return (
                <tr key={code} className="tabular-nums [&>td]:px-3 [&>td]:py-1.5">
                  <td className="whitespace-nowrap">{wilayaLabel(code, i18n.language)}</td>
                  {priced.map((p) => {
                    const fee = p.fees.find((f) => f.wilayaCode === code)?.[type] ?? null;
                    const stats = perf.get(`${p.carrier}|${code}`);
                    const dr = stats ? rate(stats.delivered, stats.delivered + stats.returned) : null;
                    return (
                      <td key={p.carrier} className={cn(win?.carrier === p.carrier && priced.length > 1 && 'bg-success/10 font-semibold text-success')}>
                        {dzd(fee)}
                        {dr !== null ? <span className="ms-2 text-xs font-normal text-muted-foreground">{t('prices.rateShort', { rate: Math.round(dr) })}</span> : null}
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap">{win ? `${carrierName(win.carrier)} · ${dzd(win.price)}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Tab "real prices": what carriers actually charged on the merchant's parcels. */
export function RealPrices() {
  const { t, i18n } = useTranslation();
  const dzd = useDzd();
  const real = useQuery(api.carrierFees.real);
  const lists = useQuery(api.carrierFees.list);
  if (real === undefined) return <Empty text="…" />;
  const rows = real.rows.filter((r) => r.feeCount > 0).sort((a, b) => b.parcels - a.parcels);
  if (rows.length === 0) return <Empty text={t('prices.noReal')} />;
  const announced = (carrier: string, code: number, type: DeliveryType) => lists?.find((l) => l.carrier === carrier)?.fees.find((f) => f.wilayaCode === code)?.[type] ?? null;

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">{t('prices.realHint')}</p>
      <div className="overflow-x-auto rounded-2xl border bg-background">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr className="[&>th]:px-3 [&>th]:py-2 [&>th]:text-start">
              <th>{t('prices.carrier')}</th>
              <th>{t('prices.wilaya')}</th>
              <th>{t('prices.type')}</th>
              <th>{t('prices.parcels')}</th>
              <th>{t('prices.avgFee')}</th>
              <th>{t('prices.announced')}</th>
              <th>{t('prices.deliveryRate')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => {
              const ann = announced(r.carrier, r.wilayaCode, r.deliveryType);
              const diff = ann !== null && r.avgFee !== null ? r.avgFee - ann : null;
              const dr = rate(r.delivered, r.delivered + r.returned);
              return (
                <tr key={`${r.carrier}|${r.wilayaCode}|${r.deliveryType}`} className="tabular-nums [&>td]:px-3 [&>td]:py-1.5">
                  <td>{carrierName(r.carrier)}</td>
                  <td className="whitespace-nowrap">{wilayaLabel(r.wilayaCode, i18n.language)}</td>
                  <td>{t(`prices.${r.deliveryType}`)}</td>
                  <td>{r.feeCount}</td>
                  <td className="font-semibold">{dzd(r.avgFee)}</td>
                  <td>
                    {dzd(ann)}
                    {diff !== null && diff !== 0 ? (
                      <span className={cn('ms-2 text-xs', diff > 0 ? 'text-destructive' : 'text-success')}>
                        {diff > 0 ? '+' : '−'}
                        {dzd(Math.abs(diff))}
                      </span>
                    ) : null}
                  </td>
                  <td>{dr === null ? '—' : `${Math.round(dr)}%`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {real.truncated ? <p className="text-xs text-muted-foreground">{t('prices.truncated')}</p> : null}
    </div>
  );
}
