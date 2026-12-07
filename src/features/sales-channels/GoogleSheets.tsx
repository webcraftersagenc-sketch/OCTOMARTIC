import { useState } from 'react';
import { ExternalLink, FileSpreadsheet, ListChecks, LogOut, Pause, Play, Plus, RefreshCw, Save, Sheet as SheetIcon, Trash2, X } from 'lucide-react';
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { SHEET_FIELDS, type SheetField } from '@shared/sheets';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useMe } from '@/hooks/useMe';
import { errorCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { pickSpreadsheet } from './googlePicker';

type Source = FunctionReturnType<typeof api.sheets.list>[number];
type GoogleAccount = FunctionReturnType<typeof api.google.accounts>[number];

const PUBLIC = 'public';

function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function PillButton({ onClick, children, disabled }: { onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-primary/40 bg-background pe-4 text-sm font-semibold shadow-sm transition hover:border-primary disabled:opacity-50"
    >
      <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground">
        <Plus className="size-6" />
      </span>
      {children}
    </button>
  );
}

export function GoogleSheets() {
  const { t } = useTranslation();
  const me = useMe();
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const sources = useQuery(api.sheets.list);
  const accounts = useQuery(api.google.accounts);
  const config = useQuery(api.google.config);
  const [params, setParams] = useSearchParams();
  const [consent, setConsent] = useState(false);
  const [adding, setAdding] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const googleResult = params.get('google');

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Connecting an account only shows once the platform has Google keys (or one is already connected). */}
        {config?.enabled || (accounts?.length ?? 0) > 0 ? (
          <PillButton onClick={() => setConsent(true)} disabled={!isManager}>
            {t('googleX.account')} <GoogleG className="size-5" />
          </PillButton>
        ) : (
          <span />
        )}
        <PillButton onClick={() => setAdding(true)} disabled={!isManager}>
          {t('googleX.sheet')} <FileSpreadsheet className="size-5 text-success" />
        </PillButton>
      </div>

      {googleResult ? (
        <div
          className={cn(
            'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm',
            googleResult === 'connected' ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive',
          )}
        >
          <span>{t(`googleX.result.${googleResult === 'connected' || googleResult === 'cancelled' ? googleResult : 'failed'}`)}</span>
          <button
            type="button"
            aria-label="close"
            onClick={() => {
              const next = new URLSearchParams(params);
              next.delete('google');
              setParams(next, { replace: true });
            }}
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {addedCount > 0 ? (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-success/10 px-3 py-2 text-sm text-success">
          <span>{t('googleX.addedMany', { count: addedCount })}</span>
          <button type="button" aria-label="close" onClick={() => setAddedCount(0)}>
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      {accounts && accounts.length > 0 ? <AccountList accounts={accounts} canEdit={isManager} /> : null}

      <Card>
        <CardHeader className="text-primary">{t('sheetsX.sheets')}</CardHeader>
        <CardBody>
          {sources === undefined ? (
            <PageLoader />
          ) : sources.length === 0 ? (
            <div className="grid gap-2 py-8 text-center text-sm text-muted-foreground">
              <p>{t('sheetsX.none')}</p>
              <p className="text-xs">{t('googleX.emptyHint')}</p>
            </div>
          ) : (
            <ul className="grid gap-3">
              {sources.map((s) => (
                <SourceRow key={s._id} s={s} canEdit={isManager} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <ConsentModal open={consent} onClose={() => setConsent(false)} enabled={config?.enabled ?? false} />
      {adding ? <AddSheetModal onClose={() => setAdding(false)} onAdded={setAddedCount} accounts={accounts ?? []} pickerReady={Boolean(config?.apiKey && config.appId)} config={config} /> : null}
    </div>
  );
}

function AccountList({ accounts, canEdit }: { accounts: GoogleAccount[]; canEdit: boolean }) {
  const { t } = useTranslation();
  const disconnect = useMutation(api.google.disconnect);
  return (
    <ul className="flex flex-wrap gap-2">
      {accounts.map((a) => (
        <li key={a._id} className="flex items-center gap-2 rounded-full border bg-background py-1 ps-2 pe-1 text-sm">
          <GoogleG className="size-4" />
          <span dir="ltr">{a.email}</span>
          {a.status === 'revoked' ? <span className="rounded bg-destructive/10 px-1.5 text-xs text-destructive">{t('googleX.revoked')}</span> : null}
          {canEdit ? (
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-destructive"
              onClick={async () => {
                if (window.confirm(t('googleX.confirmDisconnect', { email: a.email }))) await disconnect({ accountId: a._id });
              }}
            >
              <LogOut className="size-4" /> {t('googleX.disconnect')}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function ConsentModal({ open, onClose, enabled }: { open: boolean; onClose: () => void; enabled: boolean }) {
  const { t } = useTranslation();
  const start = useAction(api.google.startConnect);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sections = t('googleX.terms', { returnObjects: true }) as unknown as { h: string; p: string }[];
  return (
    <Modal open={open} onClose={onClose} title={t('googleX.account')}>
      <div className="max-h-[55vh] overflow-y-auto rounded-xl bg-muted p-4 text-sm leading-relaxed">
        <h3 className="mb-2 text-lg font-bold">{t('googleX.termsTitle')}</h3>
        <p className="mb-3">
          {t('googleX.limitedUse')}{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer" className="text-primary underline">
            Google API Services User Data Policy
          </a>
          {t('googleX.limitedUseTail')}
        </p>
        {sections.map((s) => (
          <section key={s.h} className="mb-3">
            <h4 className="font-semibold">{s.h}</h4>
            <p className="text-muted-foreground">{s.p}</p>
          </section>
        ))}
        <a href="/privacy" target="_blank" rel="noreferrer" className="text-primary underline">
          {t('googleX.fullPolicy')}
        </a>
      </div>
      {!enabled ? <p className="mt-3 rounded-md bg-amber-500/10 px-3 py-2 text-sm text-amber-700">{t('googleX.notConfigured')}</p> : null}
      <div className="mt-2">
        <ErrorText code={error} />
      </div>
      <div className="mt-4 flex justify-center gap-3">
        <Button variant="destructive" onClick={onClose}>
          {t('common.cancel')} <X />
        </Button>
        <Button
          className="bg-success text-white hover:bg-success/90"
          disabled={busy || !enabled}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              const { url } = await start({});
              window.location.assign(url);
            } catch (e) {
              setError(errorCode(e));
              setBusy(false);
            }
          }}
        >
          {t('googleX.accept')} <GoogleG className="size-4" />
        </Button>
      </div>
    </Modal>
  );
}

function AddSheetModal({
  onClose,
  accounts,
  pickerReady,
  config,
  onAdded,
}: {
  onClose: () => void;
  onAdded: (count: number) => void;
  accounts: GoogleAccount[];
  pickerReady: boolean;
  config: FunctionReturnType<typeof api.google.config> | undefined;
}) {
  const { t, i18n } = useTranslation();
  const active = accounts.filter((a) => a.status === 'active');
  const [account, setAccount] = useState<string>(active[0]?._id ?? PUBLIC);
  const [file, setFile] = useState<{ id: string; name: string } | null>(null);
  const [tabs, setTabs] = useState<{ sheetId: number; title: string }[]>([]);
  const [tabId, setTabId] = useState<number | null>(null);
  const [url, setUrl] = useState('');
  const [storeName, setStoreName] = useState('');
  const [startRow, setStartRow] = useState(2);
  const [merge, setMerge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lineError, setLineError] = useState<string | null>(null);
  const pickerToken = useAction(api.google.pickerToken);
  const listTabs = useAction(api.google.listTabs);
  const addFromGoogle = useMutation(api.sheets.addFromGoogle);
  const addPublic = useMutation(api.sheets.add);
  const isPublic = account === PUBLIC;
  const accountId = account as Id<'googleAccounts'>;

  const chooseFile = async () => {
    if (!config?.apiKey || !config.appId) return;
    setError(null);
    setBusy(true);
    try {
      const tok = await pickerToken({ accountId });
      if (!tok.ok) return setError(tok.error);
      const doc = await pickSpreadsheet({ accessToken: tok.accessToken, apiKey: config.apiKey, appId: config.appId, locale: i18n.language, title: t('googleX.chooseFile') });
      if (!doc) return;
      setFile(doc);
      setTabs([]);
      setTabId(null);
      const res = await listTabs({ accountId, spreadsheetId: doc.id });
      if (!res.ok) return setError(res.error);
      setTabs(res.tabs);
      setTabId(res.tabs[0]?.sheetId ?? null);
    } catch (e) {
      setError(e instanceof Error && e.message === 'picker_load_failed' ? 'google_unreachable' : errorCode(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setError(null);
    setLineError(null);
    setBusy(true);
    const options = { storeName: storeName.trim() || undefined, startRow, mergeVariant: merge };
    try {
      if (isPublic) {
        // One link per line: each line becomes its own sheet; stop at the first bad line.
        const lines = url.split(/\s+/).map((l) => l.trim()).filter(Boolean);
        for (const [i, line] of lines.entries()) {
          try {
            await addPublic({ url: line, ...options });
          } catch (e) {
            setUrl(lines.slice(i).join('\n'));
            setLineError(lines.length > 1 ? t('googleX.linkFailed', { line: i + 1 }) : null);
            throw e;
          }
        }
        if (lines.length > 1) onAdded(lines.length);
      } else {
        const tab = tabs.find((x) => x.sheetId === tabId);
        if (!file || !tab) return setError('sheet_pick_required');
        await addFromGoogle({ accountId, spreadsheetId: file.id, fileName: file.name, tabId: tab.sheetId, tabTitle: tab.title, ...options });
      }
      onClose();
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={t('googleX.syncTitle')} className="max-w-3xl">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t('googleX.chooseAccount')}>
          {(id) => (
            <Select id={id} value={account} onChange={(e) => setAccount(e.target.value)}>
              {active.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.email}
                </option>
              ))}
              <option value={PUBLIC}>{t('googleX.publicLink')}</option>
            </Select>
          )}
        </Field>
        {isPublic ? (
          <Field label={t('googleX.urls')} className="sm:col-span-1 lg:col-span-2">
            {(id) => (
              <textarea
                id={id}
                dir="ltr"
                rows={3}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder={'https://docs.google.com/spreadsheets/d/…\nhttps://docs.google.com/spreadsheets/d/…'}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            )}
          </Field>
        ) : (
          <>
            <Field label={t('googleX.chooseFile')}>
              {(id) => (
                <Button id={id} type="button" variant="outline" className="w-full justify-start truncate" disabled={busy || !pickerReady} onClick={() => void chooseFile()}>
                  <FileSpreadsheet className="text-success" /> <span className="truncate">{file?.name ?? t('googleX.choose')}</span>
                </Button>
              )}
            </Field>
            <Field label={t('googleX.chooseSheet')}>
              {(id) => (
                <Select id={id} value={tabId ?? ''} disabled={tabs.length === 0} onChange={(e) => setTabId(Number(e.target.value))}>
                  {tabs.length === 0 ? <option value="">{t('googleX.choose')}</option> : null}
                  {tabs.map((tab) => (
                    <option key={tab.sheetId} value={tab.sheetId}>
                      {tab.title}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </>
        )}
        <Field label={t('googleX.storeName')}>
          {(id) => <Input id={id} placeholder={t('googleX.storeName')} value={storeName} onChange={(e) => setStoreName(e.target.value)} />}
        </Field>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          {t('googleX.merge')}
          <button
            type="button"
            role="switch"
            aria-checked={merge}
            onClick={() => setMerge(!merge)}
            className={cn('relative h-6 w-11 rounded-full transition', merge ? 'bg-success' : 'bg-destructive/60')}
          >
            <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', merge ? 'start-5.5' : 'start-0.5')} />
          </button>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          {t('googleX.startRow')}
          <Input type="number" min={2} max={1000} className="h-9 w-28" value={startRow} onChange={(e) => setStartRow(Math.max(2, Math.trunc(Number(e.target.value)) || 2))} />
        </label>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t('googleX.startRowHint')}</p>
      {!isPublic && !pickerReady ? <p className="mt-2 text-sm text-amber-700">{t('googleX.pickerNotConfigured')}</p> : null}
      {isPublic ? <p className="mt-2 text-xs text-muted-foreground">{t('googleX.publicHint')}</p> : null}

      <div className="mt-2 flex flex-wrap items-baseline gap-1 text-sm">
        {lineError ? <span className="text-destructive">{lineError}</span> : null}
        <ErrorText code={error} />
      </div>
      <div className="mt-4 flex justify-end gap-3 border-t pt-4">
        <Button variant="destructive" onClick={onClose}>
          <X /> {t('common.cancel')}
        </Button>
        <Button className="bg-success text-white hover:bg-success/90" disabled={busy || (isPublic ? !url.trim() : !file || tabId === null)} onClick={() => void save()}>
          <Save /> {t('common.save')}
        </Button>
      </div>
    </Modal>
  );
}

function SourceRow({ s, canEdit }: { s: Source; canEdit: boolean }) {
  const { t, i18n } = useTranslation();
  const syncNow = useAction(api.sheets.syncNow);
  const setActive = useMutation(api.sheets.setActive);
  const remove = useMutation(api.sheets.remove);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mapped = SHEET_FIELDS.filter((f) => s.mapping[f] !== undefined);
  const missing = (['name', 'phone'] as const).filter((f) => s.mapping[f] === undefined);
  const shownError = error ?? s.lastError;
  const label = s.fileName ? `${s.fileName}${s.tabTitle ? ` › ${s.tabTitle}` : ''}` : s.url;

  return (
    <li className={cn('grid gap-2 rounded-xl border p-3', !s.active && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-2">
        {s.google ? <GoogleG className="size-5" /> : <SheetIcon className="size-5 text-success" />}
        <a href={s.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm text-primary hover:underline" dir="auto">
          {label}
        </a>
        {s.storeName ? <span className="rounded bg-primary/10 px-2 py-0.5 text-xs text-primary">{s.storeName}</span> : null}
        {s.active ? null : <span className="rounded bg-muted px-2 text-xs">{t('sheetsX.paused')}</span>}
      </div>
      <p className="text-xs text-muted-foreground">
        {s.lastSyncAt ? t('sheetsX.lastSync', { date: formatDateTime(s.lastSyncAt, i18n.language) }) : t('sheetsX.neverSynced')}
        {s.lastSyncAt && !s.lastError ? ` · ${t('sheetsX.stats', { total: s.totalRows, created: s.lastCreated, skipped: s.lastSkipped })}` : ''}
        {s.startRow !== 2 ? ` · ${t('googleX.startRow')} ${s.startRow}` : ''}
        {s.mergeVariant ? ` · ${t('googleX.merged')}` : ''}
      </p>
      {s.headers.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1 text-xs">
          <span className="text-muted-foreground">{t('sheetsX.columns')}:</span>
          {mapped.map((f: SheetField) => (
            <span key={f} className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">
              {t(`sheetsX.fields.${f}`)} ← <span dir="auto">{s.headers[s.mapping[f] ?? -1]}</span>
            </span>
          ))}
          {missing.length ? (
            <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive">
              {t('sheetsX.missing', { fields: missing.map((f) => t(`sheetsX.fields.${f}`)).join('، ') })}
            </span>
          ) : null}
        </div>
      ) : null}
      <ErrorText code={shownError} />
      {notice ? <p className="text-sm text-success">{notice}</p> : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              setNotice(null);
              try {
                const res = await syncNow({ sourceId: s._id });
                if (res.ok) setNotice(t('sheetsX.result', res));
                else setError(res.error);
              } catch (err) {
                setError(errorCode(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <RefreshCw className={cn(busy && 'animate-spin')} /> {busy ? t('sheetsX.syncing') : t('sheetsX.syncNow')}
          </Button>
          <Button size="sm" variant="outline" onClick={() => void setActive({ sourceId: s._id, active: !s.active })}>
            {s.active ? <Pause /> : <Play />} {s.active ? t('sheetsX.pause') : t('sheetsX.resume')}
          </Button>
          <Link to="/app/orders" className="inline-flex h-8 items-center gap-1 rounded-md border border-primary/40 px-3 text-xs text-primary hover:bg-primary/10">
            <ListChecks className="size-4" /> {t('googleX.viewOrders')}
          </Link>
          <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1 rounded-md border px-3 text-xs hover:bg-accent">
            <ExternalLink className="size-4" /> {t('sheetsX.open')}
          </a>
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive"
            onClick={async () => {
              if (window.confirm(t('sheetsX.confirmRemove'))) await remove({ sourceId: s._id });
            }}
          >
            <Trash2 /> {t('sheetsX.remove')}
          </Button>
        </div>
      ) : null}
    </li>
  );
}
