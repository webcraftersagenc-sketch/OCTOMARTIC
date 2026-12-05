import { cn } from '@/lib/utils';

export interface TabDef<K extends string> {
  key: K;
  label: string;
}


export function PageTabs<K extends string>({ tabs, value, onChange }: { tabs: readonly TabDef<K>[]; value: K; onChange: (k: K) => void }) {
  return (
    <div role="tablist" className="mb-5 flex flex-wrap justify-center gap-2">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          role="tab"
          type="button"
          aria-selected={value === tab.key}
          onClick={() => onChange(tab.key)}
          className={cn(
            'min-w-32 rounded-lg border-2 px-5 py-2.5 text-sm font-medium transition-colors',
            value === tab.key ? 'border-primary bg-primary text-primary-foreground' : 'border-primary/40 bg-background hover:bg-primary/5',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
