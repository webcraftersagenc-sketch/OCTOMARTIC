import type { ReactNode } from 'react';
import { Headset } from '@phosphor-icons/react';
import { Link, NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Logo } from '@/components/shell/Logo';
import { BRAND } from '@/config/brand';
import { cn } from '@/lib/utils';
import { AuthIllustration } from './AuthIllustration';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn('rounded-full px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition sm:px-5 sm:text-sm', isActive ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30' : 'hover:text-primary');
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-gradient-to-br from-[oklch(0.985_0.01_295)] via-[oklch(0.965_0.025_295)] to-[oklch(0.94_0.05_295)] dark:from-[oklch(0.17_0.04_290)] dark:via-[oklch(0.2_0.05_290)] dark:to-[oklch(0.24_0.08_290)]">
      {/* Soft corner orbs */}
      <div className="pointer-events-none absolute -top-40 -start-32 size-[26rem] rounded-full bg-gradient-to-br from-primary/60 to-fuchsia-300/30" />
      <div className="pointer-events-none absolute -bottom-44 -start-40 size-[24rem] rounded-full bg-primary/15" />
      <div className="pointer-events-none absolute -top-24 -end-24 size-80 rounded-full bg-primary/20" />
      <div className="pointer-events-none absolute -bottom-48 -end-20 size-[28rem] rounded-full bg-gradient-to-tl from-primary/70 to-fuchsia-400/20" />

      <header className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-between gap-2 px-3 py-4 sm:gap-3 md:px-6">
        <Link to="/" aria-label={BRAND.name}>
          <Logo withName nameClassName="max-sm:hidden" />
        </Link>
        <nav className="flex rounded-full bg-white/70 p-1 shadow-sm backdrop-blur dark:bg-white/10">
          <NavLink to="/signup" className={tab}>
            {t('auth.signUp')}
          </NavLink>
          <NavLink to="/login" className={tab}>
            {t('auth.signIn')}
          </NavLink>
        </nav>
        <LanguageSwitcher />
      </header>

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-center gap-8 px-4 md:px-6 lg:grid-cols-2">
        <AuthIllustration />
        <main className="flex min-w-0 justify-center py-8">
          <div className="w-full max-w-lg min-w-0">
            <h1 className="mb-8 text-center text-3xl font-bold text-ink dark:text-white">{title}</h1>
            {children}
          </div>
        </main>
      </div>

      <a
        href={`tel:${BRAND.supportPhoneIntl}`}
        aria-label={t('shell.support')}
        className="fixed bottom-5 end-5 z-20 grid size-14 place-items-center rounded-full bg-primary text-white shadow-xl shadow-primary/40 transition hover:-translate-y-0.5"
      >
        <Headset weight="fill" className="size-7" />
      </a>
    </div>
  );
}
