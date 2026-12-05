import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Centered dialog with its title as a pill on the top edge. */
export function Modal({ open, onClose, title, children, className }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; className?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto p-4 pt-10">
      <button type="button" aria-label="close" tabIndex={-1} className="fixed inset-0 bg-black/50" onClick={onClose} />
      <section role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={cn('relative w-full max-w-2xl rounded-2xl border-2 border-primary/40 bg-background p-5 pt-9 shadow-2xl', className)}>
        <h2 className="absolute -top-4 start-1/2 max-w-[85%] -translate-x-1/2 truncate rounded-full bg-primary px-5 py-1.5 text-sm font-semibold text-primary-foreground rtl:translate-x-1/2">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label="close" className="absolute end-3 top-3 grid size-7 place-items-center rounded-full bg-primary/10 text-primary hover:bg-primary/20">
          <X className="size-4" />
        </button>
        {children}
      </section>
    </div>
  );
}
