export const DATE_RANGES = ['allTime', 'today', 'yesterday', 'week', 'month', 'custom'] as const;
export type DateRange = (typeof DATE_RANGES)[number];
