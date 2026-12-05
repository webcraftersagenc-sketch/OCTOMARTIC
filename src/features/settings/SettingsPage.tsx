import { useState } from 'react';
import { Save } from 'lucide-react';
import { useMutation } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { ErrorText } from '@/components/data/ErrorText';
import { PageTabs } from '@/components/data/PageTabs';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input, PasswordInput } from '@/components/ui/input';
import { useMe } from '@/hooks/useMe';
import { useTab } from '@/hooks/useTab';
import { errorCode } from '@/lib/errors';
import { PaymentTab } from './PaymentTab';

const TABS = ['userInfo', 'payment'] as const;
type Me = NonNullable<ReturnType<typeof useMe>>;

export function SettingsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  const me = useMe();
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`settings.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'payment' ? (
        me ? <PaymentTab canManage={Boolean(me.merchant) && (me.role === 'owner' || me.role === 'manager')} /> : null
      ) : me ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <ProfileCard me={me} />
          <PasswordCard />
          {me.merchant && (me.role === 'owner' || me.role === 'manager') ? <CallSettingsCard me={me} /> : null}
        </div>
      ) : null}
    </>
  );
}

function SavedNote({ show, text }: { show: boolean; text: string }) {
  return show ? <p className="text-sm text-success">{text}</p> : null;
}

function ProfileCard({ me }: { me: Me }) {
  const { t } = useTranslation();
  const updateProfile = useMutation(api.users.updateProfile);
  const [firstName, setFirstName] = useState(me.user.firstName ?? '');
  const [lastName, setLastName] = useState(me.user.lastName ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const initial = (firstName || me.user.email || '?').charAt(0).toUpperCase();

  return (
    <Card>
      <CardHeader className="text-primary">{t('settings.accountInfo')}</CardHeader>
      <CardBody className="flex flex-col gap-6 sm:flex-row">
        <span className="grid size-20 shrink-0 place-items-center self-center rounded-full bg-primary/15 text-3xl font-bold text-primary">{initial}</span>
        <form
          className="grid flex-1 gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setSaved(false);
            try {
              await updateProfile({ firstName, lastName });
              setSaved(true);
            } catch (err) {
              setError(errorCode(err));
            }
          }}
        >
          <Field label={t('auth.firstName')}>{(id) => <Input id={id} autoComplete="given-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />}</Field>
          <Field label={t('auth.lastName')}>{(id) => <Input id={id} autoComplete="family-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />}</Field>
          <Field label={t('auth.email')}>{(id) => <Input id={id} type="email" dir="ltr" value={me.user.email ?? ''} disabled />}</Field>
          <Field label={t('settingsX.store')}>{(id) => <Input id={id} dir="ltr" value={me.merchant?.slug ?? ''} disabled />}</Field>
          <ErrorText code={error} />
          <SavedNote show={saved} text={t('call.saved')} />
          <Button type="submit" variant="success" size="sm" className="justify-self-end">
            {t('common.save')} <Save />
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

function PasswordCard() {
  const { t } = useTranslation();
  const changePassword = useMutation(api.auth.changePassword);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <Card>
      <CardHeader className="text-primary">{t('settings.changePassword')}</CardHeader>
      <CardBody>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setSaved(false);
            if (next !== confirm) {
              setError('passwordMismatch');
              return;
            }
            try {
              const res = await changePassword({ currentPassword: current, newPassword: next });
              if (!res.success) {
                setError(res.userError.error);
                return;
              }
              setCurrent('');
              setNext('');
              setConfirm('');
              setSaved(true);
            } catch (err) {
              setError(errorCode(err));
            }
          }}
        >
          <Field label={t('settings.oldPassword')}>{(id) => <PasswordInput id={id} autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />}</Field>
          <Field label={t('settings.newPassword')}>{(id) => <PasswordInput id={id} autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />}</Field>
          <Field label={t('auth.confirmPassword')}>{(id) => <PasswordInput id={id} autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />}</Field>
          <ErrorText code={error} />
          <SavedNote show={saved} text={t('settingsX.passwordChanged')} />
          <Button type="submit" variant="success" size="sm" className="justify-self-end">
            {t('common.save')} <Save />
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

function CallSettingsCard({ me }: { me: Me }) {
  const { t } = useTranslation();
  const updateSettings = useMutation(api.merchants.updateSettings);
  const settings = me.merchant?.settings;
  const [max, setMax] = useState(settings?.maxCallAttempts ?? 3);
  const [delays, setDelays] = useState((settings?.retryDelayMinutes ?? [30, 120, 1440]).join(', '));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  return (
    <Card>
      <CardHeader className="text-primary">{t('settingsX.callSettings')}</CardHeader>
      <CardBody>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setSaved(false);
            const parsed = delays
              .split(/[,،\s]+/)
              .filter(Boolean)
              .map(Number);
            if (parsed.length === 0 || parsed.some((n) => !Number.isFinite(n) || n <= 0)) {
              setError('INVALID_INPUT');
              return;
            }
            try {
              await updateSettings({ maxCallAttempts: max, retryDelayMinutes: parsed });
              setSaved(true);
            } catch (err) {
              setError(errorCode(err));
            }
          }}
        >
          <Field label={t('settingsX.maxAttempts')}>{(id) => <Input id={id} type="number" min={1} max={10} value={max} onChange={(e) => setMax(Number(e.target.value) || 1)} />}</Field>
          <Field label={t('settingsX.retryDelays')}>{(id) => <Input id={id} dir="ltr" value={delays} onChange={(e) => setDelays(e.target.value)} />}</Field>
          <ErrorText code={error} />
          <SavedNote show={saved} text={t('call.saved')} />
          <Button type="submit" variant="success" size="sm" className="justify-self-end">
            {t('common.save')} <Save />
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
