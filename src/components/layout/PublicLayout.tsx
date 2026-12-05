import { useState } from 'react';
import { ArrowLeft, ArrowRight, EnvelopeSimple, List, Moon, Phone, Sun, UserCircle, X } from '@phosphor-icons/react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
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

/** Glowing gradient tile with the white brand mark. */
export function BrandTile({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'grid size-12 shrink-0 place-items-center rounded-[15px] bg-[linear-gradient(145deg,#e4baff,#8a35ff_48%,#4a00d4)] shadow-[0_0_26px_#872aff]',
        className,
      )}
    >
      <img src="/brand/mark-128.png" alt="" className="size-[78%] brightness-0 invert drop-shadow-[0_0_8px_white]" />
    </span>
  );
}

const ROUND =
  'grid size-11 shrink-0 place-items-center rounded-full border border-[#7142c6] bg-[linear-gradient(145deg,#5520a2,#26005d)] text-white transition hover:shadow-[0_0_18px_#8c35ff] focus-visible:ring-4 focus-visible:ring-[#8c35ff]/50 focus-visible:outline-none';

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
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[#f7f3ff] text-[#180b3d] dark:bg-[#0d0026] dark:text-white">
      <header className="sticky top-0 z-30 bg-[#17003f] text-white">
        <div className="mx-auto flex h-[82px] w-[min(1200px,calc(100%-32px))] items-center justify-between gap-4 max-sm:h-[68px]">
          <Link to="/" aria-label={BRAND.name} className="flex items-center gap-2.5 rounded-xl focus-visible:ring-4 focus-visible:ring-[#8c35ff]/50 focus-visible:outline-none">
            <BrandTile className="max-sm:size-10" />
            <span className="text-xl font-bold tracking-tight max-sm:hidden">{BRAND.name}</span>
          </Link>
          <nav className="hidden items-center gap-2 lg:flex">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={cn(
                  'rounded-full px-4 py-1.5 text-[0.95rem] transition',
                  l.active ? 'bg-[linear-gradient(90deg,#8c35ff,#5a0be4)] font-semibold shadow-[0_0_18px_#8c35ff]' : 'text-white/70 hover:text-white',
                )}
              >
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2.5">
            <span className="max-sm:hidden [&_select]:border-[#7142c6] [&_select]:bg-[#26005d] [&_select]:text-white">
              <LanguageSwitcher />
            </span>
            <button type="button" onClick={toggleTheme} aria-label={t('nav.toggleTheme')} className={ROUND}>
              {theme === 'dark' ? <Moon weight="duotone" className="size-5" /> : <Sun weight="duotone" className="size-5" />}
            </button>
            <Link to="/login" aria-label={t('auth.signIn')} className={ROUND}>
              <UserCircle weight="duotone" className="size-6" />
            </Link>
            <Link
              to="/signup"
              className="hidden items-center gap-2 rounded-full bg-[linear-gradient(90deg,#8c35ff,#5a0be4)] px-5 py-2.5 text-sm font-semibold whitespace-nowrap shadow-[0_0_18px_#8c35ff] transition hover:-translate-y-0.5 sm:inline-flex"
            >
              {t('nav.startNow')}
              <ForwardArrow className="size-4" />
            </Link>
            <button type="button" className={cn(ROUND, 'lg:hidden')} aria-label={t('nav.home')} aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
              {menuOpen ? <X className="size-5" /> : <List className="size-5" />}
            </button>
          </div>
        </div>
        {menuOpen ? (
          <nav className="border-t border-white/10 px-4 py-3 lg:hidden">
            <div className="mb-2 sm:hidden [&_select]:bg-[#26005d] [&_select]:text-white">
              <LanguageSwitcher />
            </div>
            {[...links, { to: '/signup', label: t('nav.startNow'), active: false }].map((l) => (
              <Link key={l.to} to={l.to} onClick={() => setMenuOpen(false)} className={cn('block rounded-xl px-3 py-2.5', l.active ? 'bg-[#8c35ff] font-semibold' : 'text-white/80')}>
                {l.label}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer id="contact" className="relative scroll-mt-24 overflow-hidden bg-[linear-gradient(160deg,#d8b9ff,#8b35ff_55%,#4d00ce)] text-white">
        {/* Page-coloured arc cut into the top, then the wave */}
        <div className="absolute -top-[115px] -left-[10%] h-[180px] w-[120%] rounded-[50%] bg-[#f7f3ff] dark:bg-[#0d0026]" />
        <div className="absolute inset-x-[-5%] top-[35px] -bottom-[100px] rotate-[-3deg] rounded-t-[50%] bg-[linear-gradient(160deg,#8b3bff,#3d00b8)]" />
        <div className="absolute bottom-6 start-[6%] h-14 w-20 bg-[radial-gradient(#d9b8ff_2px,transparent_2px)] [background-size:14px_14px] opacity-35" />
        <div className="relative mx-auto flex w-[min(1200px,calc(100%-32px))] flex-col items-center gap-5 pt-14 pb-10 text-center">
          <BrandTile className="size-[72px] rounded-[22px]" />
          <p className="text-lg font-bold">{BRAND.name}</p>
          <div className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-sm text-white/85" dir="ltr">
            <a href={`mailto:${BRAND.supportEmail}`} className="inline-flex items-center gap-2 hover:text-white">
              <EnvelopeSimple weight="bold" className="size-4" />
              {BRAND.supportEmail}
            </a>
            <a href={`tel:${BRAND.supportPhoneIntl}`} className="inline-flex items-center gap-2 hover:text-white">
              <Phone weight="bold" className="size-4" />
              {BRAND.supportPhone}
            </a>
          </div>
          <p className="text-xs text-white/60">
            © {COPYRIGHT_YEAR} {BRAND.name} · <Link to="/privacy" className="hover:text-white">{t('nav.privacy')}</Link>
          </p>
        </div>
      </footer>
    </div>
  );
}
