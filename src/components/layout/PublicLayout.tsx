import { useState } from 'react';
import { ArrowLeft, ArrowRight, List, Moon, Sun, X } from '@phosphor-icons/react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/shell/Logo';
import { BRAND } from '@/config/brand';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/utils';
import { LanguageSwitcher } from './LanguageSwitcher';

const COPYRIGHT_YEAR = new Date().getFullYear();

/** Arrow that points "forward" in the current reading direction. */
export function ForwardArrow({ className }: { className?: string }) {
  const { i18n } = useTranslation();
  const Icon = i18n.dir() === 'rtl' ? ArrowLeft : ArrowRight;
  return <Icon weight="bold" className={className} />;
}

export function PublicLayout() {
  const { t } = useTranslation();
  const [theme, toggleTheme] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const links = [
    { to: '/', label: t('nav.home'), active: pathname === '/' && !hash },
    { to: '/features', label: t('nav.features'), active: pathname === '/features' },
    { to: '/pricing', label: t('nav.pricing'), active: pathname === '/pricing' },
    { to: '/#faq', label: t('nav.faq'), active: hash === '#faq' },
    { to: '/#contact', label: t('nav.contact'), active: hash === '#contact' },
  ];
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-transparent bg-background/70 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-4 md:px-6">
          <Link to="/" aria-label={BRAND.name} className="rounded-lg focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none">
            <Logo withName nameClassName="max-sm:hidden" />
          </Link>
          <nav className="hidden items-center gap-8 text-[0.95rem] font-medium lg:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={cn(
                  'relative py-2 transition-colors hover:text-primary',
                  l.active && 'text-primary after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:rounded-full after:bg-primary',
                )}
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="max-sm:hidden">
              <LanguageSwitcher />
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('nav.toggleTheme')}
              className="grid size-10 place-items-center rounded-full transition hover:bg-primary/10 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              {theme === 'dark' ? <Moon weight="duotone" className="size-6" /> : <Sun weight="duotone" className="size-6" />}
            </button>
            <Link to="/login" className="hidden text-sm font-medium whitespace-nowrap hover:text-primary sm:inline">
              {t('auth.signIn')}
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-primary-foreground shadow-lg shadow-primary/30 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none"
            >
              {t('nav.startNow')}
              <ForwardArrow className="size-4" />
            </Link>
            <button
              type="button"
              className="grid size-10 place-items-center rounded-full hover:bg-primary/10 lg:hidden"
              aria-label={t('nav.home')}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X className="size-6" /> : <List className="size-6" />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav className="border-t bg-background px-4 py-3 lg:hidden">
            <div className="mb-2 sm:hidden">
              <LanguageSwitcher />
            </div>
            {[...links, { to: '/login', label: t('auth.signIn'), active: false }].map((l) => (
              <Link key={l.to} to={l.to} onClick={() => setMenuOpen(false)} className={cn('block rounded-lg px-3 py-2.5', l.active && 'bg-primary/10 text-primary')}>
                {l.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer id="contact" className="scroll-mt-24 bg-ink text-white/70">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-3 md:px-6">
          <div className="flex flex-col items-center gap-3 md:items-start">
            <img src="/brand/logo-full.png" alt={BRAND.name} width={180} height={129} className="h-auto w-40" />
          </div>
          <div className="flex flex-col items-center gap-2 text-sm md:items-start">
            <p className="mb-1 font-semibold text-white">{t('landing.contactTitle')}</p>
            <a href={`mailto:${BRAND.supportEmail}`} className="hover:text-white" dir="ltr">
              {BRAND.supportEmail}
            </a>
            <a href={`tel:${BRAND.supportPhoneIntl}`} className="hover:text-white" dir="ltr">
              {BRAND.supportPhone}
            </a>
          </div>
          <div className="flex flex-col items-center gap-2 text-sm md:items-start">
            <Link to="/privacy" className="hover:text-white">
              {t('nav.privacy')}
            </Link>
            <Link to="/pricing" className="hover:text-white">
              {t('nav.pricing')}
            </Link>
            <span className="mt-2 text-white/50">
              © {COPYRIGHT_YEAR} {BRAND.name}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
