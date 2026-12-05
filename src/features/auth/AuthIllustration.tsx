import { useTranslation } from 'react-i18next';

/**
 * Brand artwork (public/brand/auth-art.webp, cropped from design/auth-bg.png) with the
 * full-colour Tawsill mark placed over the artwork's centre tile.
 */
export function AuthIllustration() {
  const { t } = useTranslation();
  return (
    <div aria-hidden="true" className="relative hidden flex-col items-center justify-center py-6 lg:flex">
      <div className="relative w-full max-w-[30rem]">
        <img src="/brand/auth-art.webp" alt="" width={900} height={1151} className="w-full rounded-[2rem] [mask-image:radial-gradient(ellipse_at_center,black_62%,transparent_100%)]" />
        <span className="absolute top-[42.3%] left-[43.3%] grid aspect-square w-[31%] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[22%] bg-white shadow-[0_20px_50px_-12px_oklch(0.52_0.24_290/0.6)] ring-4 ring-white/70">
          <img src="/brand/mark-256.png" alt="" className="w-[82%] drop-shadow-[0_8px_14px_oklch(0.52_0.24_290/0.4)]" />
        </span>
      </div>
      <p className="relative -mt-6 text-center text-xl font-bold text-ink dark:text-white">{t('auth.heroTitle')}</p>
      <p className="relative mt-1 max-w-sm text-center text-muted-foreground">{t('auth.heroSubtitle')}</p>
    </div>
  );
}
