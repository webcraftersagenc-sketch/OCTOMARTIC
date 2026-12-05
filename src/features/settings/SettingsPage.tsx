import { Save } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ComingSoon } from '@/components/data/ComingSoon';
import { PageTabs } from '@/components/data/PageTabs';
import { useTab } from '@/hooks/useTab';
import { Button } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Field, Input, PasswordInput } from '@/components/ui/input';

const TABS = ['userInfo', 'payment'] as const;

export function SettingsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useTab(TABS);
  return (
    <>
      <PageTabs tabs={TABS.map((k) => ({ key: k, label: t(`settings.${k}`) }))} value={tab} onChange={setTab} />
      {tab === 'payment' ? (
        <ComingSoon />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader className="text-primary">{t('settings.accountInfo')}</CardHeader>
            <CardBody className="flex flex-col gap-6 sm:flex-row">
              <span className="grid size-20 shrink-0 place-items-center self-center rounded-full bg-primary/15 text-3xl font-bold text-primary">
                A
              </span>
              <form className="grid flex-1 gap-3" onSubmit={(e) => e.preventDefault()}>
                <Field label={t('auth.firstName')}>{(id) => <Input id={id} autoComplete="given-name" />}</Field>
                <Field label={t('auth.lastName')}>{(id) => <Input id={id} autoComplete="family-name" />}</Field>
                <Field label={t('auth.email')}>{(id) => <Input id={id} type="email" autoComplete="email" />}</Field>
                <Field label={t('auth.storeName')}>{(id) => <Input id={id} disabled />}</Field>
                <Button type="submit" variant="success" size="sm" className="justify-self-end">
                  {t('common.save')} <Save />
                </Button>
              </form>
            </CardBody>
          </Card>
          <Card>
            <CardHeader className="text-primary">{t('settings.changePassword')}</CardHeader>
            <CardBody>
              <form className="grid gap-3" onSubmit={(e) => e.preventDefault()}>
                <Field label={t('settings.oldPassword')}>{(id) => <PasswordInput id={id} autoComplete="current-password" />}</Field>
                <Field label={t('settings.newPassword')}>{(id) => <PasswordInput id={id} autoComplete="new-password" />}</Field>
                <Field label={t('auth.confirmPassword')}>{(id) => <PasswordInput id={id} autoComplete="new-password" />}</Field>
                <Button type="submit" variant="success" size="sm" className="justify-self-end">
                  {t('common.save')} <Save />
                </Button>
              </form>
            </CardBody>
          </Card>
        </div>
      )}
    </>
  );
}
