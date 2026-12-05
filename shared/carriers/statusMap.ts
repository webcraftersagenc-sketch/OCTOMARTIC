import type { ShippingStatus } from '../statuses';

export function normalizeRawStatus(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_]+/g, ' ')
    .trim();
}

/** Builds a case/accent-insensitive lookup from a { ourStatus: [raw statuses] } table. */
export function buildStatusMap(table: Record<ShippingStatus, readonly string[]>): (raw: string) => ShippingStatus | null {
  const map = new Map<string, ShippingStatus>();
  for (const [status, raws] of Object.entries(table) as [ShippingStatus, readonly string[]][]) {
    for (const raw of raws) map.set(normalizeRawStatus(raw), status);
  }
  return (raw) => map.get(normalizeRawStatus(raw)) ?? null;
}
