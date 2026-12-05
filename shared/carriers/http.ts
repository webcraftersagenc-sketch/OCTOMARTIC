import { CarrierError, type FetchFn } from './types';

/** Fetches JSON and turns transport/HTTP problems into CarrierError kinds. */
export async function requestJson(fetchFn: FetchFn, url: string, init: RequestInit, label: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchFn(url, { ...init, headers: { Accept: 'application/json', ...init.headers } });
  } catch (e) {
    throw new CarrierError(`${label}: network error: ${String(e)}`, 'network');
  }
  if (res.status === 401 || res.status === 403) throw new CarrierError(`${label}: invalid credentials`, 'auth');
  if (res.status === 404) throw new CarrierError(`${label}: parcel not found`, 'not_found');
  if (res.status === 429) throw new CarrierError(`${label}: rate limited`, 'rate_limited');
  if (!res.ok) throw new CarrierError(`${label}: HTTP ${res.status}`, 'bad_response');
  const body: unknown = await res.json().catch(() => null);
  if (body === null) throw new CarrierError(`${label}: unexpected response`, 'bad_response');
  return body;
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

/** Parses "2026-12-05 14:03:00", ISO strings, or "05/12/2026 14:03". */
export function parseDate(raw: string): number | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(s);
  const t = dmy ? Date.parse(`${dmy[3]}-${dmy[2]}-${dmy[1]}T${dmy[4] ?? '00'}:${dmy[5] ?? '00'}:00`) : Date.parse(s.replace(' ', 'T'));
  return Number.isFinite(t) ? t : undefined;
}

/**
 * Most tracking endpoints answer list-style queries; always pick the row for the exact tracking
 * number (never "the first row"), or another parcel's status could land on this order.
 * Accepts {tracking: row}, {data: {tracking: row}}, {data: [rows]} or [rows].
 */
export function rowForTracking(body: unknown, trackingId: string, key = 'tracking'): Record<string, unknown> | null {
  const fromList = (list: unknown[]) => list.find((r): r is Record<string, unknown> => isRecord(r) && str(r[key]) === trackingId) ?? null;
  if (Array.isArray(body)) return fromList(body);
  if (!isRecord(body)) return null;
  const data = body.data;
  if (Array.isArray(data)) return fromList(data);
  const map = isRecord(data) ? data : body;
  const row = map[trackingId];
  return isRecord(row) ? row : null;
}
