export const DATE_RANGES = ['allTime', 'today', 'yesterday', 'week', 'month', 'custom'] as const;
export type DateRange = (typeof DATE_RANGES)[number];

const DAY = 86_400_000;

/** [from, to) in epoch ms for a preset range, in the user's local time. */
export function rangeBounds(range: DateRange, now: number): { from: number; to: number } {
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
    case 'month':
    case 'custom':
      return { from: today - 29 * DAY, to: today + DAY };
    case 'allTime':
      return { from: 0, to: today + DAY };
  }
}
