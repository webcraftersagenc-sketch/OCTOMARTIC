import { useState } from 'react';
import { useAction, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { ComingSoon } from '@/components/data/ComingSoon';
import { ErrorText } from '@/components/data/ErrorText';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input, PasswordInput } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { useTab } from '@/hooks/useTab';
import { errorCode } from '@/lib/errors';
import { cn } from '@/lib/utils';

const TABS = ['companies', 'announcedPrices', 'wilayaCompany', 'realPrices'] as const;

export function DeliveryPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`delivery.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'companies' ? <YalidineCard /> : <ComingSoon />}
    </>
  );
}

function YalidineCard() {
  const { t } = useTranslation();
  const me = useMe();
  const accounts = useQuery(api.carrierAccounts.list);
  const save = useAction(api.carrierAccounts.save);
  const [apiId, setApiId] = useState('');
  const [apiToken, setApiToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const account = accounts?.find((a) => a.carrier === 'yalidine');
  const isManager = me?.role === 'owner' || me?.role === 'manager';
  const state = !account ? 'none' : account.status === 'active' ? 'active' : 'invalid';

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader className="flex items-center justify-between text-primary">
        {t('deliveryX.yalidineTitle')}
        <span
          className={cn(
            'rounded-full px-2.5 py-0.5 text-xs font-medium',
            state === 'active' && 'bg-success/15 text-success',
            state === 'invalid' && 'bg-destructive/15 text-destructive',
            state === 'none' && 'bg-muted text-muted-foreground',
          )}
        >
          {state === 'active' ? t('deliveryX.active') : state === 'invalid' ? t('deliveryX.invalid') : t('deliveryX.notConfigured')}
        </span>
      </CardHeader>
      <CardBody>
        <p className="mb-3 text-sm text-muted-foreground">{t('deliveryX.hint')}</p>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setSaved(false);
            try {
              await save({ carrier: 'yalidine', apiId, apiToken });
              setApiId('');
              setApiToken('');
              setSaved(true);
            } catch (err) {
              setError(errorCode(err));
            }
          }}
        >
          <fieldset disabled={!isManager} className="grid gap-3">
            <Field label={t('deliveryX.apiId')}>{(id) => <Input id={id} dir="ltr" required autoComplete="off" value={apiId} onChange={(e) => setApiId(e.target.value)} />}</Field>
            <Field label={t('deliveryX.apiToken')}>{(id) => <PasswordInput id={id} dir="ltr" required autoComplete="off" value={apiToken} onChange={(e) => setApiToken(e.target.value)} />}</Field>
          </fieldset>
          <ErrorText code={error} />
          {saved ? <p className="text-sm text-success">{t('deliveryX.saved')}</p> : null}
          <Button type="submit" disabled={!isManager}>
            {t('deliveryX.save')}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
