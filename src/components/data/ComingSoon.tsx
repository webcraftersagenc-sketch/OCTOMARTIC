import { useTranslation } from 'react-i18next';

export function ComingSoon() {
  const { t } = useTranslation();
  return (
    <div className="relative overflow-hidden rounded-2xl bg-primary/80 p-3">
      <div className="pointer-events-none absolute -start-24 -top-24 size-96 rounded-full bg-sidebar/40" />
      <div className="pointer-events-none absolute -bottom-32 -end-16 size-96 rounded-full bg-white/20" />
      <div className="relative grid min-h-96 place-items-center rounded-xl bg-background/85 text-center">
        <div>
          <p className="text-4xl font-black tracking-wide text-primary">{t('common.comingSoon')}…</p>
          <p className="mt-2 text-sm">{t('common.comingSoonSubtitle')}</p>
        </div>
      </div>
    </div>
  );
}
