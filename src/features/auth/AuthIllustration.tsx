import { FileSpreadsheet, Package, ShoppingBag, Store, Truck, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';

const ORBIT = [ShoppingBag, FileSpreadsheet, Store, Truck, Package, Zap];

/** Hub-and-spokes illustration: stores and carriers connected to one platform. */
export function AuthIllustration() {
  const { t } = useTranslation();
  return (
    <div className="relative hidden flex-col items-center justify-center overflow-hidden bg-primary/5 p-10 lg:flex">
      <div className="pointer-events-none absolute -start-20 -top-20 size-72 rounded-full bg-primary/15" />
      <div className="pointer-events-none absolute -bottom-24 -start-10 size-80 rounded-full bg-primary/10" />
      <div className="relative size-80">
        <div className="absolute inset-8 rounded-full border-2 border-dashed border-primary/30" />
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid size-28 place-items-center rounded-3xl bg-primary text-5xl font-black text-primary-foreground shadow-xl">
            {BRAND.name.charAt(0)}
          </span>
        </div>
        {ORBIT.map((Icon, i) => {
          const angle = (i / ORBIT.length) * 2 * Math.PI - Math.PI / 2;
          return (
            <span
              key={i}
              className="absolute grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-primary/30 bg-background text-primary shadow"
              style={{ left: `${50 + 45 * Math.cos(angle)}%`, top: `${50 + 45 * Math.sin(angle)}%` }}
            >
              <Icon className="size-6" />
            </span>
          );
        })}
      </div>
      <p className="relative mt-10 text-4xl font-black text-sidebar">{BRAND.name}</p>
      <p className="relative mt-2 text-center text-lg font-semibold text-primary">{t('auth.heroTitle')}</p>
      <p className="relative mt-1 max-w-sm text-center text-sm text-muted-foreground">{t('auth.heroSubtitle')}</p>
    </div>
  );
}
