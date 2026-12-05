import { useState } from 'react';
import { CirclePlay } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import type { Messages } from '@/i18n/locales/ar';

type TutorialKey = keyof Messages['tutorials']['items'];
const ORDER: readonly TutorialKey[] = [
  'intro', 'stats', 'stores', 'sheets', 'carriers', 'orders1', 'orders2', 'tracking',
  'stock', 'team', 'distribution', 'prices', 'wilayas', 'couriers', 'report',
];

export function TutorialsPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const items = ORDER.map((k, i) => ({ key: k, n: i + 1, title: t(`tutorials.items.${k}`) })).filter((it) =>
    it.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('tutorials.search')} className="mb-5 w-64" />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-7">
        {items.map((it) => (
          <button key={it.key} type="button" className="group text-start">
            <span className="grid aspect-video place-items-center rounded-lg border-2 border-primary/30 bg-sidebar text-white transition group-hover:border-primary">
              <CirclePlay className="size-10 opacity-80 transition group-hover:scale-110" />
            </span>
            <span className="mt-1.5 block text-xs font-medium">
              ({String(it.n).padStart(2, '0')}) {it.title}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
