import { useState } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { api } from '@convex/_generated/api';
import { ComingSoon } from '@/components/data/ComingSoon';
import { ErrorText } from '@/components/data/ErrorText';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { useTab } from '@/hooks/useTab';
import { errorCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import { GoogleSheets } from './GoogleSheets';

const TABS = ['stores', 'sheets', 'leads'] as const;

export function SalesChannelsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`sales.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'stores' ? <ShopifyStores /> : tab === 'sheets' ? <GoogleSheets /> : <ComingSoon />}
    </>
  );
}

function ShopifyStores() {
  const { t, i18n } = useTranslation();
  const me = useMe();
  const [params] = useSearchParams();
  const stores = useQuery(api.shopify.stores.list);
  const startInstall = useAction(api.shopify.stores.startInstall);
  const disconnect = useMutation(api.shopify.stores.disconnect);
  const [shop, setShop] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const result = params.get('shopify');

  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
      <Card>
        <CardHeader className="text-primary">{t('salesX.connectShopify')}</CardHeader>
        <CardBody>
          {result === 'connected' ? <p className="mb-3 rounded-md bg-success/10 px-3 py-2 text-sm text-success">{t('salesX.connected')}</p> : null}
          {result && result !== 'connected' ? <p className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{t('salesX.failed', { reason: result })}</p> : null}
          <form
            className="grid gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError(null);
              try {
                const { url } = await startInstall({ shop });
                window.location.assign(url);
              } catch (err) {
                setError(errorCode(err));
                setBusy(false);
              }
            }}
          >
            <Field label={t('salesX.shopDomain')}>
              {(id) => <Input id={id} dir="ltr" required placeholder="mystore.myshopify.com" value={shop} onChange={(e) => setShop(e.target.value)} disabled={!isManager} />}
            </Field>
            <ErrorText code={error} />
            <Button type="submit" disabled={busy || !isManager}>
              {t('salesX.connect')}
            </Button>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader className="text-primary">{t('sales.stores')}</CardHeader>
        <CardBody>
          {stores === undefined ? null : stores.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">{t('sales.empty')}</p>
          ) : (
            <ul className="divide-y">
              {stores.map((s) => (
                <li key={s._id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="rounded bg-[#95bf47]/15 px-2 py-0.5 text-xs font-semibold text-[#5e8e3e]">Shopify</span>
                  <span dir="ltr" className="font-mono text-sm">{s.shopDomain}</span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs', s.status === 'active' ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground')}>
                    {s.status === 'active' ? t('salesX.active') : t('salesX.disconnected')}
                  </span>
                  <span className="text-xs text-muted-foreground">{formatDateTime(s.connectedAt, i18n.language)}</span>
                  {isManager && s.status === 'active' ? (
                    <Button size="sm" variant="outline" className="ms-auto" onClick={() => void disconnect({ storeId: s._id })}>
                      {t('salesX.disconnect')}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
