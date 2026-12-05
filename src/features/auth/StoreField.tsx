import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';
import { FieldError } from './FieldError';

export function StoreField({ error }: { error?: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="store" className="text-sm font-medium">
        {t('auth.storeName')}
      </label>
      {/* Subdomain is always LTR, even in Arabic. */}
      <div dir="ltr" className="flex h-10 overflow-hidden rounded-md border border-input focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        <span className="grid place-items-center bg-primary px-3 text-sm text-primary-foreground">www.</span>
        <input
          id="store"
          name="store"
          autoComplete="organization"
          placeholder={t('auth.storeNameHint')}
          aria-invalid={error ? true : undefined}
          className="min-w-0 flex-1 bg-background px-3 text-sm outline-none"
        />
        <span className="grid place-items-center bg-primary px-3 text-sm text-primary-foreground">.{BRAND.storeDomain}</span>
      </div>
      <FieldError code={error} />
    </div>
  );
}
