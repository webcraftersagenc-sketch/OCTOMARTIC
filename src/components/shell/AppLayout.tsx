import { useState } from 'react';
import { Headset } from 'lucide-react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { agentCanOpen } from '@/config/navigation';
import { useMe } from '@/hooks/useMe';
import { AccountPending } from './AccountPending';
import { VerifyEmail } from './VerifyEmail';
import { RequireAuth } from './RequireAuth';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { TrialBanner } from './TrialBanner';

export function AppLayout() {
  return (
    <RequireAuth>
      <Shell />
    </RequireAuth>
  );
}

function Shell() {
  const { t } = useTranslation();
  const me = useMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const { pathname } = useLocation();
  const merchant = me?.merchant;
  if (!me || !merchant) return null;
  if (me.user.needsEmailVerification) return <VerifyEmail email={me.user.email ?? ''} />;
  if (merchant.status !== 'active') return <AccountPending status={merchant.status} email={me.user.email ?? ''} store={merchant.slug} />;
  // Confirmation agents work only on the orders page.
  if (me.role === 'agent' && !agentCanOpen(pathname)) return <Navigate to="/app/orders" replace />;

  const daysLeft = Math.max(0, Math.ceil((merchant.trialEndsAt - now) / 86_400_000));
  const userName = [me.user.firstName, me.user.lastName].filter(Boolean).join(' ') || me.user.email || '—';

  return (
    <div className="min-h-dvh bg-muted/40">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen ? (
        <button type="button" aria-hidden tabIndex={-1} className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setMenuOpen(false)} />
      ) : null}
      <div className="md:ps-16">
        <Topbar
          plan={{
            planName: merchant.plan === 'trial' ? t('shell.freePlan') : merchant.name,
            balance: 0,
            remainingOrders: Math.max(0, merchant.orderQuota - merchant.ordersUsed),
            totalOrders: merchant.orderQuota,
          }}
          userName={userName}
          role={me.role}
          onOpenMenu={() => setMenuOpen(true)}
        />
        <main className="p-3 md:p-5">
          {merchant.plan === 'trial' ? <TrialBanner daysLeft={daysLeft} /> : null}
          <Outlet />
        </main>
      </div>
      <a
        id="support"
        href="#support"
        aria-label={t('shell.support')}
        className="fixed bottom-5 end-5 z-30 grid size-12 place-items-center rounded-full bg-success text-white shadow-lg"
      >
        <Headset className="size-6" />
      </a>
    </div>
  );
}
