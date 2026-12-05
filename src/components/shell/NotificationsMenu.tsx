import { useCallback, useState } from 'react';
import { Bell } from 'lucide-react';
import { useMutation, useQuery } from 'convex/react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { useDismiss } from '@/hooks/useDismiss';
import { cn } from '@/lib/utils';

const TABS = ['notifOrders', 'notifStock', 'notifLost'] as const;
type Tab = (typeof TABS)[number];

export function NotificationsMenu() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const alerts = useQuery(api.alerts.unseen) ?? [];
  const markSeen = useMutation(api.alerts.markSeen);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('notifOrders');
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);

  const visible = alerts.filter((a) => (tab === 'notifLost' ? a.type === 'stalled' : tab === 'notifOrders' ? a.type !== 'stalled' : false));

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={t('shell.notifications')}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-9 place-items-center rounded-full text-primary hover:bg-primary/10"
      >
        <Bell className="size-6" />
        <span className="absolute -end-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
          {alerts.length}
        </span>
      </button>
      {open ? (
        <div className="absolute end-0 top-11 z-50 w-80 rounded-xl border bg-popover p-3 shadow-lg">
          <div role="tablist" className="mb-3 grid grid-cols-3 gap-1 text-sm">
            {TABS.map((k) => (
              <button
                key={k}
                role="tab"
                type="button"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn('rounded-md py-1.5', tab === k ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-accent')}
              >
                {t(`shell.${k}`)}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="rounded-lg border py-3 text-center text-sm font-medium">{t('shell.noNotifications')}</p>
          ) : (
            <ul className="max-h-80 space-y-1.5 overflow-y-auto">
              {visible.map((a) => (
                <li key={a._id}>
                  <button
                    type="button"
                    onClick={() => {
                      void markSeen({ alertId: a._id });
                      close();
                      if (a.orderId) void navigate(`/app/orders?order=${a.orderId}`);
                    }}
                    className="w-full rounded-lg border px-3 py-2 text-start text-sm hover:bg-accent"
                  >
                    <span className="font-medium">{t(`statuses.alert.${a.type}`)}</span> {a.orderName}
                    <span className="block text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString(i18n.language)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
