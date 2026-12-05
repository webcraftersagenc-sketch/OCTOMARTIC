import { useCallback, useState } from 'react';
import { ChevronDown, CircleUser, Headset, LogOut } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuthActions } from '@convex-dev/auth/react';
import type { Role } from '@shared/statuses';
import { useDismiss } from '@/hooks/useDismiss';

export function UserMenu({ name, role }: { name: string; role: Role | null }) {
  const { t } = useTranslation();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full py-1 pe-2 ps-1 hover:bg-accent">
        <span className="grid size-9 place-items-center rounded-full bg-primary/15 font-bold text-primary">{name.charAt(0).toUpperCase()}</span>
        <span className="hidden max-w-48 truncate text-sm lg:inline">
          {role ? `${t(`statuses.role.${role}`)}: ` : ''}
          {name}
        </span>
        <ChevronDown className="size-4" />
      </button>
      {open ? (
        <div className="absolute end-0 top-12 z-50 w-48 rounded-xl border bg-popover p-1.5 text-sm shadow-lg">
          <Link to="/app/settings" onClick={close} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <CircleUser className="size-4 text-primary" /> {t('shell.profile')}
          </Link>
          <a href="#support" onClick={close} className="flex items-center gap-2 rounded-md px-3 py-2 hover:bg-accent">
            <Headset className="size-4 text-primary" /> {t('shell.support')}
          </a>
          <button
            type="button"
            onClick={async () => {
              close();
              await signOut();
              void navigate('/login', { replace: true });
            }}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-start text-destructive hover:bg-accent"
          >
            <LogOut className="size-4" /> {t('shell.logout')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
