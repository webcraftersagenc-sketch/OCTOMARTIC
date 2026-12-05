import { useState } from 'react';
import { Headset } from 'lucide-react';
import { Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Sidebar } from './Sidebar';
import { Topbar, type PlanSummary } from './Topbar';
import { TrialBanner } from './TrialBanner';

// TODO(M1): load from Convex (merchant subscription + current user).
const DEMO_PLAN: PlanSummary = { planName: '', balance: 0, remainingOrders: 5000, totalOrders: 5000 };
const DEMO_USER = 'Admin';
const DEMO_TRIAL_DAYS = 10;

export function AppLayout() {
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <div className="min-h-dvh bg-muted/40">
      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen ? (
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}
      <div className="md:ps-16">
        <Topbar
          plan={{ ...DEMO_PLAN, planName: t('shell.freePlan') }}
          userName={DEMO_USER}
          onOpenMenu={() => setMenuOpen(true)}
        />
        <main className="p-3 md:p-5">
          <TrialBanner daysLeft={DEMO_TRIAL_DAYS} />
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
