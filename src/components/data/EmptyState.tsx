import { PackageOpen } from 'lucide-react';
import type { ReactNode } from 'react';

export function EmptyState({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <p className="text-xl font-medium">{title}</p>
      <PackageOpen className="size-24 text-muted-foreground/40" strokeWidth={1} />
      {action}
    </div>
  );
}
