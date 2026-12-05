import { BRAND } from '@/config/brand';
import { cn } from '@/lib/utils';

/** Placeholder mark until the final logo is ready. */
export function Logo({ withName = false, className, nameClassName }: { withName?: boolean; className?: string; nameClassName?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-lg font-black text-primary-foreground">
        {BRAND.name.charAt(0)}
      </span>
      {withName ? <span className={cn('truncate text-lg font-bold', nameClassName)}>{BRAND.name}</span> : null}
    </span>
  );
}
