import { Link, NavLink, Outlet } from 'react-router';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';
import { LanguageSwitcher } from './LanguageSwitcher';

const COPYRIGHT_YEAR = new Date().getFullYear();

export function PublicLayout() {
  const { t } = useTranslation();
  const links = [
    { to: '/', label: t('nav.home') },
    { to: '/features', label: t('nav.features') },
    { to: '/pricing', label: t('nav.pricing') },
    { to: '/privacy', label: t('nav.privacy') },
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="text-lg font-bold text-primary">
            {BRAND.name}
          </Link>
          <nav className="hidden gap-6 text-sm md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end className={({ isActive }) => (isActive ? 'font-semibold text-primary' : '')}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <Link to="/login" className="text-sm">
              {t('auth.signIn')}
            </Link>
            <Link to="/signup" className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
              {t('auth.signUp')}
            </Link>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        © {COPYRIGHT_YEAR} {BRAND.name}
      </footer>
    </div>
  );
}
