import { carrierInfo, CARRIER_CATALOG, type CarrierInfo } from './catalog';
import { ecotrackAdapter } from './platforms/ecotrack';
import { maystroAdapter } from './platforms/maystro';
import { noestAdapter } from './platforms/noest';
import { procolisAdapter } from './platforms/procolis';
import { yalidineAdapter } from './platforms/yalidine';
import { zrAdapter } from './platforms/zr';
import { normalizeRawStatus } from './statusMap';
import type { CarrierId, PlatformAdapter, PlatformId } from './types';

// Each adapter has its own credential type; the registry erases it at the boundary.
export const PLATFORM_ADAPTERS: Record<PlatformId, PlatformAdapter<unknown>> = {
  yalidine: yalidineAdapter as PlatformAdapter<unknown>,
  ecotrack: ecotrackAdapter as PlatformAdapter<unknown>,
  procolis: procolisAdapter as PlatformAdapter<unknown>,
  noest: noestAdapter as PlatformAdapter<unknown>,
  maystro: maystroAdapter as PlatformAdapter<unknown>,
  zr: zrAdapter as PlatformAdapter<unknown>,
};

export function getCarrier(id: CarrierId): { info: CarrierInfo; adapter: PlatformAdapter<unknown> } | null {
  const info = carrierInfo(id);
  return info ? { info, adapter: PLATFORM_ADAPTERS[info.platform] } : null;
}

const squash = (s: string) => normalizeRawStatus(s).replace(/[^a-z0-9]/g, '');
// Longest names first so "ZR Express (Procolis)" is not taken for "ZR Express".
const MATCHERS = CARRIER_CATALOG.map((c) => ({ id: c.id, name: squash(c.name), keys: [squash(c.name), c.id] })).sort((a, b) => b.name.length - a.name.length);

/** Maps a free-text company name (e.g. Shopify's tracking_company) to a catalog id. */
export function detectCarrier(company: string | null | undefined): CarrierId | null {
  if (!company) return null;
  const s = squash(company);
  if (!s) return null;
  const hit = MATCHERS.find((m) => m.keys.some((k) => k.length >= 3 && (s === k || s.includes(k))));
  return hit?.id ?? null;
}
