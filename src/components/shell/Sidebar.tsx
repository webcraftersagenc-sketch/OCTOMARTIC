import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import { useQuery } from 'convex/react';
import { api } from '@convex/_generated/api';
import { agentCanOpen, APP_NAV } from '@/config/navigation';
import { useMe } from '@/hooks/useMe';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';

/**
 * Desktop: icon rail that expands on hover. Mobile: drawer controlled by `open`.
 */
export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { t } = useTranslation();
  const isAdmin = useQuery(api.billing.isPlatformAdmin);
  const isAgent = useMe()?.role === 'agent';
  const all = isAdmin ? [...APP_NAV, { to: '/app/admin/payments', labelKey: 'nav.payments' as const, icon: ShieldCheck }] : APP_NAV;
  const nav = isAgent ? all.filter((n) => agentCanOpen(n.to)) : all;
  return (
    <aside
      className={cn(
        'group/sidebar fixed inset-y-0 start-0 z-40 flex flex-col bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200',
        'w-60 md:w-16 md:hover:w-60',
        open ? 'translate-x-0' : 'max-md:ltr:-translate-x-full max-md:rtl:translate-x-full',
      )}
    >
      <div className="flex h-16 items-center px-3.5">
        <Logo withName nameClassName="md:hidden md:group-hover/sidebar:inline" />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-2.5 py-4">
        {nav.map(({ to, labelKey, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/app'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex h-10 items-center gap-3 rounded-lg px-2.5 text-sm transition-colors hover:bg-sidebar-accent',
                isActive && 'bg-sidebar-accent font-semibold text-white',
              )
            }
          >
            <Icon className="size-5 shrink-0" />
            <span className="truncate md:hidden md:group-hover/sidebar:inline">{t(labelKey)}</span>
          </NavLink>
        ))}
      </nav>
      <div className="m-2.5 hidden rounded-lg border border-white/20 p-2 text-xs group-hover/sidebar:block max-md:block">
        <span className="rounded bg-destructive px-1.5 py-0.5 font-semibold text-white">{t('nav.soon')}</span>
        <div className="mt-2 grid grid-cols-2 gap-2 text-center">
          <span className="flex flex-col items-center gap-1">
            <Smartphone className="size-4" />
            {t('nav.deliveryApp')}
          </span>
          <span className="flex flex-col items-center gap-1">
            <Wallet className="size-4" />
            {t('nav.sellerApp')}
          </span>
        </div>
      </div>
    </aside>
  );
}
