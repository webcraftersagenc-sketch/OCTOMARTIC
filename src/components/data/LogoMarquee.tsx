import { useState, type ReactNode } from 'react';
import { Pause, Play } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export interface MarqueeItem {
  id: string;
  content: ReactNode;
}

/**
 * Endless horizontal logo strip. The list is rendered twice and shifted by half its
 * width, so the loop is seamless. Pauses on hover and focus, has a pause button, and
 * stays still when the visitor prefers reduced motion.
 */
export function LogoMarquee({ items, seconds = 40, className }: { items: MarqueeItem[]; seconds?: number; className?: string }) {
  const { t } = useTranslation();
  const [playing, setPlaying] = useState(true);
  const copy = (hidden: boolean) =>
    items.map((item) => (
      <li key={`${item.id}-${hidden ? 'b' : 'a'}`} aria-hidden={hidden || undefined} className="shrink-0">
        {item.content}
      </li>
    ));
  return (
    <div className={cn('group relative', className)}>
      <div className="overflow-hidden py-4 [mask-image:linear-gradient(90deg,transparent,black_12%,black_88%,transparent)]" dir="ltr">
        <ul
          className={cn(
            'flex w-max gap-4 [animation:marquee_var(--marquee-duration)_linear_infinite] group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused] motion-reduce:[animation:none]',
            !playing && '[animation-play-state:paused]',
          )}
          style={{ ['--marquee-duration' as string]: `${seconds}s` }}
        >
          {copy(false)}
          {copy(true)}
        </ul>
      </div>
      <button
        type="button"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? t('common.pause') : t('common.play')}
        className="absolute end-0 top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-[#160039]/70 text-white transition hover:bg-[#160039] focus-visible:ring-4 focus-visible:ring-[#b46aff]/50 focus-visible:outline-none motion-reduce:hidden"
      >
        {playing ? <Pause weight="fill" className="size-4" /> : <Play weight="fill" className="size-4" />}
      </button>
    </div>
  );
}
