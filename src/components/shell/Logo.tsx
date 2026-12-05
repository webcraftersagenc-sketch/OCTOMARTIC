import { BRAND } from '@/config/brand';
import { cn } from '@/lib/utils';

/** The Tawsill mark (lightning parcel) with the optional wordmark set in the UI font. */
export function Logo({ withName = false, className, nameClassName }: { withName?: boolean; className?: string; nameClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)} dir="ltr">
      <img src="/brand/mark-128.png" alt={withName ? '' : BRAND.name} width={48} height={48} className="size-12 shrink-0 object-contain" />
      {withName ? <span className={cn('truncate text-2xl font-bold tracking-tight', nameClassName)}>{BRAND.name}</span> : null}
    </span>
  );
}
