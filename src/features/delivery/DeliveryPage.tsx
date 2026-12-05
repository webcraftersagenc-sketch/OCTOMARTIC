import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { CARRIER_CATALOG, type CarrierInfo } from '@shared/carriers/catalog';
import { PLATFORM_ADAPTERS } from '@shared/carriers/registry';
import { canImport } from '@shared/carriers/importParcels';
import { ErrorText } from '@/components/data/ErrorText';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { Field, Input, PasswordInput } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { CARRIER_LOGOS, DARK_LOGOS } from '@/config/carrierLogos';
import { useMe } from '@/hooks/useMe';
import { useTab } from '@/hooks/useTab';
import { errorCode } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { AnnouncedPrices, RealPrices, WilayaCompany } from './DeliveryPrices';

const TABS = ['companies', 'announcedPrices', 'wilayaCompany', 'realPrices'] as const;

/** Credential field labels are the carriers' own technical names, identical in every language. */
const FIELD_LABELS: Record<string, string> = {
  apiId: 'API ID',
  apiToken: 'API Token',
  token: 'Token',
  key: 'Key',
  userGuid: 'User GUID',
  apiKey: 'API Key',
  tenantId: 'Tenant ID',
};

const PLATFORM_NAMES: Record<CarrierInfo['platform'], string> = {
  yalidine: 'Yalidine',
  ecotrack: 'EcoTrack',
  procolis: 'Procolis',
  noest: 'NOEST',
  maystro: 'Maystro',
  zr: 'ZR Express',
};

type Account = FunctionReturnType<typeof api.carrierAccounts.list>[number];

export function DeliveryPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`delivery.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'companies' ? <Companies /> : null}
      {tab === 'announcedPrices' ? <AnnouncedPrices /> : null}
      {tab === 'wilayaCompany' ? <WilayaCompany /> : null}
      {tab === 'realPrices' ? <RealPrices /> : null}
    </>
  );
}

function Companies() {
  const { t } = useTranslation();
  const accounts = useQuery(api.carrierAccounts.list);
  const [query, setQuery] = useState('');
  const [onlyConnected, setOnlyConnected] = useState(false);
  const [open, setOpen] = useState<CarrierInfo | null>(null);

  const byCarrier = useMemo(() => new Map<string, Account>((accounts ?? []).map((a) => [a.carrier, a])), [accounts]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CARRIER_CATALOG.filter((c) => (!q || c.name.toLowerCase().includes(q) || c.id.includes(q)) && (!onlyConnected || byCarrier.has(c.id))).sort(
      (a, b) => Number(byCarrier.has(b.id)) - Number(byCarrier.has(a.id)) || Number(Boolean(b.popular)) - Number(Boolean(a.popular)) || a.name.localeCompare(b.name),
    );
  }, [query, onlyConnected, byCarrier]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('deliveryX.search')} className="ps-9" />
        </div>
        <div role="tablist" className="flex rounded-lg border-2 border-primary/40 p-0.5">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              role="tab"
              type="button"
              aria-selected={onlyConnected === v}
              onClick={() => setOnlyConnected(v)}
              className={cn('rounded-md px-4 py-1.5 text-sm font-medium', onlyConnected === v ? 'bg-primary text-primary-foreground' : 'hover:bg-primary/5')}
            >
              {v ? t('deliveryX.connected') : t('deliveryX.all')}
            </button>
          ))}
        </div>
        <span className="text-sm text-muted-foreground">{t('deliveryX.connectedCount', { count: byCarrier.size, total: CARRIER_CATALOG.length })}</span>
      </div>

      {list.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">{t('deliveryX.noResults')}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((c) => (
            <CompanyCard key={c.id} info={c} account={byCarrier.get(c.id)} onOpen={() => setOpen(c)} />
          ))}
        </ul>
      )}

      {open ? <ConnectSheet info={open} account={byCarrier.get(open.id)} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function initials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  return (words.length > 1 ? (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '') : name.slice(0, 2)).toUpperCase();
}

function StatusPill({ account }: { account: Account | undefined }) {
  const { t } = useTranslation();
  const state = !account ? 'none' : account.status;
  return (
    <span
      className={cn(
        'shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium',
        state === 'active' && 'bg-success/15 text-success',
        state === 'invalid' && 'bg-destructive/15 text-destructive',
        state === 'none' && 'bg-muted text-muted-foreground',
      )}
    >
      {state === 'active' ? t('deliveryX.active') : state === 'invalid' ? t('deliveryX.invalid') : t('deliveryX.notConfigured')}
    </span>
  );
}

function CompanyCard({ info, account, onOpen }: { info: CarrierInfo; account: Account | undefined; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <li className={cn('flex flex-col gap-3 rounded-xl border-2 bg-background p-4 transition hover:shadow-md', account ? 'border-primary/50' : 'border-border')}>
      <div className="flex items-start gap-3">
        {CARRIER_LOGOS[info.id] ? (
          <span className={cn('grid h-11 w-16 shrink-0 place-items-center rounded-lg border bg-white p-1', DARK_LOGOS.has(info.id) && 'bg-sidebar')}>
            <img src={CARRIER_LOGOS[info.id]} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
          </span>
        ) : (
          <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-sidebar text-sm font-bold text-white" dir="ltr">
            {initials(info.name)}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 font-semibold leading-tight break-words" dir="ltr">
            {info.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {t('deliveryX.platform')}: {PLATFORM_NAMES[info.platform]}
          </p>
        </div>
        <StatusPill account={account} />
      </div>
      <Button size="sm" variant={account ? 'outline' : 'default'} onClick={onOpen}>
        {account ? t('deliveryX.manage') : t('deliveryX.connect')}
      </Button>
    </li>
  );
}

function ConnectSheet({ info, account, onClose }: { info: CarrierInfo; account: Account | undefined; onClose: () => void }) {
  const { t } = useTranslation();
  const me = useMe();
  const save = useAction(api.carrierAccounts.save);
  const remove = useMutation(api.carrierAccounts.remove);
  const fields = PLATFORM_ADAPTERS[info.platform].credentialFields;
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const isManager = me?.role === 'owner' || me?.role === 'manager';

  return (
    <Sheet open onClose={onClose} title={t('deliveryX.connectTitle', { name: info.name })}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground" dir="ltr">
          {info.baseUrl.replace('https://', '')}
        </span>
        <StatusPill account={account} />
      </div>
      <p className="mb-4 rounded-lg bg-muted p-3 text-sm">{t(`deliveryX.hint.${info.platform}`)}</p>
      {info.platform === 'ecotrack' ? <p className="mb-3 text-xs font-medium">{t('importX.tokenOnly')}</p> : null}
      {account && isManager && canImport(info.platform) ? <ImportBox info={info} /> : null}
      {account ? <p className="mb-3 text-xs text-muted-foreground">{t('deliveryX.updateHint')}</p> : null}
      <form
        className="grid gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          setSaved(false);
          setBusy(true);
          try {
            await save({ carrier: info.id, credentials: values });
            setValues({});
            setSaved(true);
          } catch (err) {
            setError(errorCode(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={!isManager || busy} className="grid gap-3">
          {fields.map((f) => (
            <Field key={f.key} label={FIELD_LABELS[f.key] ?? f.key}>
              {(id) =>
                f.secret ? (
                  <PasswordInput id={id} dir="ltr" required autoComplete="off" value={values[f.key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                ) : (
                  <Input id={id} dir="ltr" required autoComplete="off" value={values[f.key] ?? ''} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                )
              }
            </Field>
          ))}
        </fieldset>
        <ErrorText code={error} />
        {saved ? <p className="text-sm text-success">{t('deliveryX.saved')}</p> : null}
        <Button type="submit" disabled={!isManager || busy}>
          {t('deliveryX.save')}
        </Button>
        {account && isManager ? (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            onClick={async () => {
              await remove({ accountId: account._id });
              onClose();
            }}
          >
            {t('deliveryX.disconnect')}
          </Button>
        ) : null}
      </form>
    </Sheet>
  );
}

/** Pulls the parcels the merchant already has at the company into orders and tracking. */
function ImportBox({ info }: { info: CarrierInfo }) {
  const { t } = useTranslation();
  const run = useAction(api.carrierImport.run);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  return (
    <div className="mb-4 grid gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
      <Button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          setResult(null);
          try {
            const res = await run({ carrier: info.id });
            if (res.ok) setResult(t('importX.result', res));
            else setError(res.error);
          } catch (err) {
            setError(errorCode(err));
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download /> {busy ? t('importX.running') : t('importX.run', { name: info.name })}
      </Button>
      {result ? <p className="text-sm text-success">{result}</p> : null}
      <ErrorText code={error} />
      <p className="text-xs text-muted-foreground">{t('importX.auto')}</p>
    </div>
  );
}
