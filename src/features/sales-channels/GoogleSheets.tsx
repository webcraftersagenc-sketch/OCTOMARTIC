import { useState } from 'react';
import { ExternalLink, Pause, Play, RefreshCw, Sheet as SheetIcon, Trash2 } from 'lucide-react';
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { SHEET_FIELDS, type SheetField } from '@shared/sheets';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { errorCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

type Source = FunctionReturnType<typeof api.sheets.list>[number];

export function GoogleSheets() {
  const { t } = useTranslation();
  const me = useMe();
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const sources = useQuery(api.sheets.list);
  const add = useMutation(api.sheets.add);
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const steps = t('sheetsX.steps', { returnObjects: true }) as unknown as string[];

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
      <Card>
        <CardHeader className="text-primary">{t('sheetsX.title')}</CardHeader>
        <CardBody className="grid gap-3">
          <ol className="list-inside list-decimal space-y-1 text-sm">
            {steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">{t('sheetsX.headersHint')}</p>
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(null);
              try {
                await add({ url });
                setUrl('');
              } catch (err) {
                setError(errorCode(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Field label={t('sheetsX.url')}>
              {(id) => (
                <Input
                  id={id}
                  dir="ltr"
                  required
                  disabled={!isManager}
                  placeholder="https://docs.google.com/spreadsheets/d/…"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              )}
            </Field>
            <ErrorText code={error} />
            <Button type="submit" disabled={busy || !isManager}>
              <SheetIcon /> {t('sheetsX.add')}
            </Button>
            <p className="text-xs text-muted-foreground">{t('sheetsX.auto')}</p>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader className="text-primary">{t('sheetsX.sheets')}</CardHeader>
        <CardBody>
          {sources === undefined ? (
            <PageLoader />
          ) : sources.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t('sheetsX.none')}</p>
          ) : (
            <ul className="grid gap-3">
              {sources.map((s) => (
                <SourceRow key={s._id} s={s} canEdit={isManager} />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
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

  return (
    <li className={cn('grid gap-2 rounded-xl border p-3', !s.active && 'opacity-60')}>
      <div className="flex flex-wrap items-center gap-2">
        <SheetIcon className="size-5 text-success" />
        <a href={s.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm text-primary hover:underline" dir="ltr">
          {s.url}
        </a>
        {s.active ? null : <span className="rounded bg-muted px-2 text-xs">{t('sheetsX.paused')}</span>}
      </div>
      <p className="text-xs text-muted-foreground">
        {s.lastSyncAt ? t('sheetsX.lastSync', { date: formatDateTime(s.lastSyncAt, i18n.language) }) : t('sheetsX.neverSynced')}
        {s.lastSyncAt && !s.lastError ? ` · ${t('sheetsX.stats', { total: s.totalRows, created: s.lastCreated, skipped: s.lastSkipped })}` : ''}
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
