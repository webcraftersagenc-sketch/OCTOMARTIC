import { CircleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

export function TrialBanner({ daysLeft }: { daysLeft: number }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto mb-4 flex max-w-4xl flex-wrap items-center gap-3 rounded-xl bg-primary px-4 py-2.5 text-sm text-primary-foreground">
      <CircleAlert className="size-6 shrink-0" />
      <p className="flex-1">{t('shell.trialBanner', { days: daysLeft })}</p>
      <Link to="/app/settings?tab=payment" className="rounded-md border border-white/70 px-3 py-1.5 font-semibold hover:bg-white/10">
        {t('shell.subscribeNow')}
      </Link>
    </div>
  );
}
