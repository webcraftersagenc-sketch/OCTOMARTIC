import type { ReactNode } from 'react';
import { Headset } from 'lucide-react';
import { NavLink } from 'react-router';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { cn } from '@/lib/utils';
import { AuthIllustration } from './AuthIllustration';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const { t } = useTranslation();
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn('rounded-md border px-4 py-1.5 text-sm font-medium', isActive ? 'border-success bg-success text-white' : 'border-foreground/40');
  return (
    <div className="flex min-h-dvh flex-col bg-amber-50/40">
      <header className="flex items-center justify-center gap-3 py-3">
        <NavLink to="/signup" className={tab}>
          {t('auth.signUp')}
        </NavLink>
        <NavLink to="/login" className={tab}>
          {t('auth.signIn')}
        </NavLink>
        <LanguageSwitcher />
      </header>
      <div className="grid flex-1 lg:grid-cols-2">
        <AuthIllustration />
        <main className="flex items-start justify-center px-4 py-8 lg:items-center">
          <div className="w-full max-w-md">
            <h1 className="mb-6 text-center text-3xl font-medium">{title}</h1>
            {children}
          </div>
        </main>
      </div>
      <a
        href="#support"
        aria-label={t('shell.support')}
        className="fixed bottom-5 end-5 grid size-12 place-items-center rounded-full bg-success text-white shadow-lg"
      >
        <Headset className="size-6" />
      </a>
    </div>
  );
}
