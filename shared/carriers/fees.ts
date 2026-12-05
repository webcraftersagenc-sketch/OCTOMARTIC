/**
 * Delivery price lists ("tarifs") read from the carrier's own API.
 *
 * - EcoTrack: GET {base}/api/v1/get/fees (Bearer token). One call returns
 *   home and stop-desk delivery prices and return fees for every wilaya.
 * - Yalidine platform: GET {base}/v1/fees/?from_wilaya_id=&to_wilaya_id= (X-API-ID / X-API-TOKEN).
 *   One call per destination wilaya, with prices per commune. We keep the
 *   lowest price of the wilaya, the "from" price the carrier advertises.
 */
import type { PlatformId } from './types';
import type { EcotrackCredentials } from './platforms/ecotrack';
import type { YalidineCredentials } from './platforms/yalidine';
import { isRecord, requestJson, str } from './http';
import type { FetchFn } from './types';

export interface WilayaFee {
  wilayaCode: number;
  home: number | null;
  stopdesk: number | null;
  returnFee: number | null;
}

export const FEE_PLATFORMS: readonly PlatformId[] = ['ecotrack', 'yalidine'];
export const canFetchFees = (p: PlatformId): boolean => FEE_PLATFORMS.includes(p);

/** A positive price, or null for "not offered" (0, empty, missing). */
function price(v: unknown): number | null {
  const n = Number(str(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function rowsByWilaya(list: unknown): Map<number, Record<string, unknown>> {
  const out = new Map<number, Record<string, unknown>>();
  if (!Array.isArray(list)) return out;
  for (const r of list) {
    if (!isRecord(r)) continue;
    const code = Number(str(r.wilaya_id));
    if (Number.isInteger(code) && code >= 1 && code <= 58) out.set(code, r);
  }
  return out;
}

export function parseEcotrackFees(body: unknown): WilayaFee[] {
  if (!isRecord(body)) return [];
  const delivery = rowsByWilaya(body.livraison);
  const returns = rowsByWilaya(body.retours);
  const fees: WilayaFee[] = [];
  for (const [wilayaCode, r] of delivery) {
    const ret = returns.get(wilayaCode);
    const home = price(r.tarif);
    const stopdesk = price(r.tarif_stopdesk);
    if (home === null && stopdesk === null) continue;
    fees.push({ wilayaCode, home, stopdesk, returnFee: ret ? (price(ret.tarif) ?? price(ret.tarif_stopdesk)) : null });
  }
  return fees.sort((a, b) => a.wilayaCode - b.wilayaCode);
}

export async function ecotrackFees(creds: EcotrackCredentials, { baseUrl, fetchFn }: { baseUrl: string; fetchFn: FetchFn }): Promise<WilayaFee[]> {
  const body = await requestJson(fetchFn, `${baseUrl}/api/v1/get/fees`, { headers: { Authorization: `Bearer ${creds.apiToken}` } }, 'EcoTrack');
  return parseEcotrackFees(body);
}

const minOf = (xs: (number | null)[]): number | null => {
  const ok = xs.filter((x): x is number => x !== null);
  return ok.length ? Math.min(...ok) : null;
};

export function parseYalidineFee(body: unknown, wilayaCode: number): WilayaFee | null {
  if (!isRecord(body)) return null;
  const communes = isRecord(body.per_commune) ? Object.values(body.per_commune).filter(isRecord) : [];
  const home = minOf(communes.map((c) => price(c.express_home)));
  const stopdesk = minOf(communes.map((c) => price(c.express_desk)));
  if (home === null && stopdesk === null) return null;
  return { wilayaCode, home, stopdesk, returnFee: price(body.retour_fee) };
}

/** 58 calls; Yalidine allows a handful per second, so they are paced. */
export async function yalidineFees(
  creds: YalidineCredentials,
  { baseUrl, fetchFn, fromWilaya, pauseMs = 700 }: { baseUrl: string; fetchFn: FetchFn; fromWilaya: number; pauseMs?: number },
): Promise<WilayaFee[]> {
  const headers = { 'X-API-ID': creds.apiId, 'X-API-TOKEN': creds.apiToken };
  const fees: WilayaFee[] = [];
  for (let to = 1; to <= 58; to++) {
    const body = await requestJson(fetchFn, `${baseUrl}/v1/fees/?from_wilaya_id=${fromWilaya}&to_wilaya_id=${to}`, { headers }, 'Yalidine');
    const fee = parseYalidineFee(body, to);
    if (fee) fees.push(fee);
    if (pauseMs > 0 && to < 58) await new Promise((r) => setTimeout(r, pauseMs));
  }
  return fees;
}

/** Cheapest carrier per wilaya for one delivery type, among the price lists given. */
export function cheapestByWilaya(lists: { carrier: string; fees: WilayaFee[] }[], type: 'home' | 'stopdesk'): Map<number, { carrier: string; price: number }> {
  const best = new Map<number, { carrier: string; price: number }>();
  for (const { carrier, fees } of lists) {
    for (const f of fees) {
      const p = f[type];
      if (p === null) continue;
      const cur = best.get(f.wilayaCode);
      if (!cur || p < cur.price) best.set(f.wilayaCode, { carrier, price: p });
    }
  }
  return best;
}
