import type { LucideIcon } from 'lucide-react';

export function StatCard({ label, value, hint, icon: Icon }: { label: string; value: string; hint?: string; icon: LucideIcon }) {
  return (
    <div className="flex items-center justify-between rounded-xl border-2 border-primary/30 bg-background p-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-baseline gap-2 font-semibold">
          {label}
          {hint ? <span className="truncate text-xs font-normal text-destructive">{hint}</span> : null}
        </p>
        <p className="mt-2 text-2xl font-bold">{value}</p>
      </div>
      <Icon className="size-10 shrink-0 text-sidebar/70" strokeWidth={1.5} />
    </div>
  );
}
