import { EnvelopeSimple, FileText, Lightning, Package, Storefront, Truck } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';

/** Order sources and carriers orbiting the platform, on a glowing podium. */
const ORBIT = [EnvelopeSimple, FileText, Storefront, Truck, Package, Lightning];

export function AuthIllustration() {
  const { t } = useTranslation();
  return (
    <div aria-hidden="true" className="relative hidden flex-col items-center justify-center py-10 lg:flex">
      {/* Dotted world */}
      <div className="absolute inset-0 bg-[radial-gradient(circle,oklch(0.6_0.15_295/0.3)_1.3px,transparent_1.7px)] [background-size:13px_13px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_70%)]" />

      <div className="relative size-[22rem]">
        <div className="absolute inset-[6%] rounded-full border-2 border-primary/35 shadow-[0_0_40px_-10px_oklch(0.52_0.24_290/0.5)]" />
        {/* Hub */}
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid size-44 place-items-center rounded-[2.5rem] bg-white/90 shadow-[0_25px_60px_-15px_oklch(0.52_0.24_290/0.6)] ring-8 ring-primary/15 backdrop-blur dark:bg-white/95">
            <img src="/brand/mark-256.png" alt="" width={144} height={144} className="size-36 drop-shadow-[0_10px_18px_oklch(0.52_0.24_290/0.45)]" />
          </span>
        </div>
        {ORBIT.map((Icon, i) => {
          const angle = (i / ORBIT.length) * 2 * Math.PI - Math.PI / 2;
          return (
            <span
              key={i}
              className="absolute grid size-[4.5rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/85 text-primary shadow-[0_12px_30px_-10px_oklch(0.52_0.24_290/0.55)] ring-4 ring-white backdrop-blur dark:bg-white/10 dark:ring-white/10"
              style={{ left: `${50 + 44 * Math.cos(angle)}%`, top: `${50 + 44 * Math.sin(angle)}%` }}
            >
              <Icon weight="duotone" className="size-8" />
            </span>
          );
        })}
        <span className="absolute top-[20%] start-[18%] size-3 rounded-full bg-primary/60" />
        <span className="absolute bottom-[22%] end-[14%] size-3 rounded-full bg-primary/60" />
      </div>

      {/* Podium */}
      <div className="relative mt-6 h-16 w-80">
        <div className="absolute inset-x-6 top-0 h-10 rounded-[50%] bg-gradient-to-b from-white to-primary/25 shadow-[0_0_30px_oklch(0.52_0.24_290/0.35)] dark:from-white/20" />
        <div className="absolute inset-x-0 top-5 h-11 -z-10 rounded-[50%] bg-gradient-to-b from-primary/20 to-primary/40" />
      </div>

      <p className="relative mt-6 text-center text-xl font-bold text-ink dark:text-white">{t('auth.heroTitle')}</p>
      <p className="relative mt-1 max-w-sm text-center text-muted-foreground">{t('auth.heroSubtitle')}</p>
    </div>
  );
}
