/**
 * Carrier logos supplied by the merchant (originals in design/carriers, served from public/carriers).
 * Carriers without an entry fall back to their initials.
 */
export const CARRIER_LOGOS: Readonly<Record<string, string>> = {
  yalidine: '/carriers/yalidine.webp',
  guepex: '/carriers/guepex.webp',
  conexlog: '/carriers/conexlog.webp',
  dhd: '/carriers/dhd.webp',
  maystro: '/carriers/maystro.webp',
  noest: '/carriers/noest.webp',
};

/** Logos drawn in white that need a dark tile behind them. */
export const DARK_LOGOS: ReadonlySet<string> = new Set(['conexlog']);
