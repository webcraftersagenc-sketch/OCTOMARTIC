export const DATE_RANGES = ['allTime', 'today', 'yesterday', 'week', 'month', 'custom'] as const;
export type DateRange = (typeof DATE_RANGES)[number];

const DAY = 86_400_000;

/** A custom range as two local calendar days, `YYYY-MM-DD`, both included. */
export interface CustomRange {
  from: string;
  to: string;
}

function localDay(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : null;
}

export function toIsoDay(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** [from, to) in epoch ms for a preset range, in the user's local time. */
export function rangeBounds(range: DateRange, now: number, custom?: CustomRange): { from: number; to: number } {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const today = start.getTime();
  switch (range) {
    case 'today':
      return { from: today, to: today + DAY };
    case 'yesterday':
      return { from: today - DAY, to: today };
    case 'week':
      return { from: today - 6 * DAY, to: today + DAY };
    case 'custom': {
      const a = custom ? localDay(custom.from) : null;
      const b = custom ? localDay(custom.to) : null;
      if (a !== null && b !== null) {
        const [lo, hi] = a <= b ? [a, b] : [b, a];
        // Add a day to the end, then snap to midnight (DST-safe).
        const end = new Date(hi + DAY + 12 * 3_600_000);
        end.setHours(0, 0, 0, 0);
        return { from: lo, to: end.getTime() };
      }
      return { from: today - 29 * DAY, to: today + DAY };
    }
    case 'month':
      return { from: today - 29 * DAY, to: today + DAY };
    case 'allTime':
      return { from: 0, to: today + DAY };
  }
}
