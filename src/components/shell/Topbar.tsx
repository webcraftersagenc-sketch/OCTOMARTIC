import { Menu, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Role } from '@shared/statuses';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { NotificationsMenu } from './NotificationsMenu';
import { UserMenu } from './UserMenu';

export interface PlanSummary {
  planName: string;
  balance: number;
  remainingOrders: number;
  totalOrders: number;
}

export function Topbar({
  plan,
  userName,
  role,
  onOpenMenu,
}: {
  plan: PlanSummary;
  userName: string;
  role: Role | null;
  onOpenMenu: () => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/95 px-3 backdrop-blur md:px-5">
      <button type="button" aria-label={t('shell.openMenu')} onClick={onOpenMenu} className="md:hidden">
        <Menu className="size-6" />
      </button>
      <span className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">{plan.planName}</span>
      <dl className="hidden gap-5 text-xs sm:flex">
        <div>
          <dt className="font-medium">{t('shell.balance')}</dt>
          <dd className="text-primary">
            {plan.balance} {t('common.dzd')}
          </dd>
        </div>
        <div>
          <dt className="font-medium">{t('shell.remainingOrders')}</dt>
          <dd className="font-semibold text-primary">
            {plan.remainingOrders}/{plan.totalOrders}
          </dd>
        </div>
      </dl>
      <div className="ms-auto flex items-center gap-2 md:gap-3">
        <a
          href="#whatsapp"
          aria-label={t('shell.whatsapp')}
          className="grid size-9 place-items-center rounded-full bg-success text-white"
        >
          <MessageCircle className="size-5" />
        </a>
        <span className="hidden rounded-md border border-primary/40 px-3 py-1.5 text-sm font-semibold lg:inline">
          {t('shell.whatsappSms')}
        </span>
        <LanguageSwitcher />
        <UserMenu name={userName} role={role} />
        <NotificationsMenu />
      </div>
    </header>
  );
}
