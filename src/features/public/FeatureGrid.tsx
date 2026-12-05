import { Check, Clock } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function FeatureGrid() {
  const { t } = useTranslation();
  const items = t('landing.featureList', { returnObjects: true });
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((f) => {
        const soon = /\((soon|قريب|bientôt)/i.test(f);
        return (
          <li key={f} className="flex items-center gap-2 rounded-xl border bg-background px-4 py-3 text-sm font-medium">
            {soon ? <Clock className="size-4 shrink-0 text-muted-foreground" /> : <Check className="size-4 shrink-0 text-success" />}
            <span className={soon ? 'text-muted-foreground' : ''}>{f}</span>
          </li>
        );
      })}
    </ul>
  );
}
