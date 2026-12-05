import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeSlash, Globe, ShoppingCart, type Icon as PhosphorIcon } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';
import { cn } from '@/lib/utils';
import { FieldError } from './FieldError';

const SHELL =
  'flex h-14 items-center gap-3 rounded-full border border-white bg-white/70 px-5 shadow-[0_8px_24px_-12px_oklch(0.52_0.24_290/0.35)] backdrop-blur transition focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/15 dark:border-white/10 dark:bg-white/5';

type FieldProps = {
  name: string;
  label: string;
  icon: PhosphorIcon;
  error?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'name'>;

/** Pill-shaped field with a leading icon. The label is kept for screen readers; the placeholder shows it visually. */
export function IconField({ name, label, icon: Icon, error, className, type, ...props }: FieldProps) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={name} className="sr-only">
        {label}
      </label>
      <div className={cn(SHELL, className)}>
        <Icon weight="fill" className="size-6 shrink-0 text-primary" />
        <input
          id={name}
          name={name}
          type={isPassword && show ? 'text' : type}
          placeholder={label}
          aria-invalid={error ? true : undefined}
          size={1} className="h-full w-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground/80"
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? t('auth.hidePassword') : t('auth.showPassword')}
            className="grid size-9 shrink-0 place-items-center rounded-full text-primary/70 hover:bg-primary/10 hover:text-primary"
          >
            {show ? <Eye weight="bold" className="size-5" /> : <EyeSlash weight="bold" className="size-5" />}
          </button>
        ) : null}
      </div>
      <FieldError code={error} />
    </div>
  );
}

/** Store address: globe block, the subdomain, then the store domain in a cart block. Always LTR. */
export function StoreField({ error }: { error?: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor="store" className="sr-only">
        {t('auth.storeName')}
      </label>
      <div
        dir="ltr"
        className="flex h-14 overflow-hidden rounded-2xl border border-white bg-white/70 shadow-[0_8px_24px_-12px_oklch(0.52_0.24_290/0.35)] backdrop-blur focus-within:ring-4 focus-within:ring-primary/15 dark:border-white/10 dark:bg-white/5"
      >
        <span className="grid w-14 shrink-0 place-items-center bg-primary text-primary-foreground sm:w-20">
          <Globe weight="bold" className="size-7" />
        </span>
        <input
          id="store"
          name="store"
          autoComplete="organization"
          placeholder={t('auth.storeNameHint')}
          aria-invalid={error ? true : undefined}
          size={1} className="w-full min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground/80"
        />
        <span className="flex shrink-0 items-center gap-2 bg-primary px-4 text-sm font-medium text-primary-foreground">
          .{BRAND.storeDomain}
          <ShoppingCart weight="bold" className="size-6" />
        </span>
      </div>
      <FieldError code={error} />
    </div>
  );
}

export function SubmitButton({ children, disabled }: { children: string; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="mt-2 h-14 rounded-full bg-gradient-to-l from-primary via-violet-600 to-fuchsia-600 text-lg font-semibold text-white shadow-xl shadow-primary/35 transition hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-primary/30 focus-visible:outline-none disabled:opacity-60"
    >
      {children}
    </button>
  );
}
