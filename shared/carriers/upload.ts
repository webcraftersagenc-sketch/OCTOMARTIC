/**
 * Creating parcels in a delivery company's system ("auto-upload"), so the merchant
 * no longer re-types each order in the carrier's dashboard. Pure apart from fetch.
 *
 * Supported platforms: Yalidine (Yalidine, Guepex, Yalitec, Economiqua, Easy & Speed,
 * WeCan) and EcoTrack (~80 companies such as DHD, Conexlog, ...).
 */
import { wilayaName } from '../wilayas';
import { isRecord, requestJson, str } from './http';
import { CarrierError, type FetchFn, type PlatformId } from './types';
import type { YalidineCredentials } from './platforms/yalidine';
import type { EcotrackCredentials } from './platforms/ecotrack';

export const UPLOAD_PLATFORMS: readonly PlatformId[] = ['yalidine', 'ecotrack'];

export function canUpload(platform: PlatformId): boolean {
  return UPLOAD_PLATFORMS.includes(platform);
}

export interface ParcelDraft {
  /** Our order number, sent as the carrier's reference so both sides match. */
  reference: string;
  customerName: string;
  /** Local format, 10 digits: 0XXXXXXXXX. */
  phone: string;
  address: string;
  wilayaCode: number;
  communeName: string;
  /** Total the driver collects (products + delivery fee charged to the customer). */
  codAmount: number;
  products: string;
  note?: string;
  stopDesk: boolean;
  /** Wilaya the parcel leaves from (the merchant's warehouse). */
  originWilayaCode: number;
}

export type UploadError = 'commune_required' | 'phone_invalid' | 'wilaya_invalid' | 'origin_required' | 'stopdesk_unsupported';

/** +213XXXXXXXXX or 0XXXXXXXXX -> 0XXXXXXXXX. */
export function localPhone(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, '');
  const m = /^(?:\+213|00213|0)([5-7]\d{8}|[2-4]\d{7})$/.exec(digits);
  return m?.[1] ? `0${m[1]}` : null;
}

/** Checks an order has what every carrier needs before calling the API. */
export function checkDraft(d: Partial<ParcelDraft>, platform: PlatformId = 'yalidine'): UploadError | null {
  // Only Yalidine asks where the parcel leaves from; EcoTrack offers its commune list instead.
  if (platform === 'yalidine' && !d.originWilayaCode) return 'origin_required';
  if (!d.wilayaCode) return 'wilaya_invalid';
  if (platform === 'yalidine' && !d.communeName?.trim()) return 'commune_required';
  if (!d.phone || !localPhone(d.phone)) return 'phone_invalid';
  return null;
}

function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/);
  const first = parts[0] ?? full;
  return { first, last: parts.slice(1).join(' ') || first };
}

async function postJson(fetchFn: FetchFn, url: string, headers: Record<string, string>, body: unknown, label: string): Promise<unknown> {
  let res: Response;
  try {
    res = await fetchFn(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new CarrierError(`${label}: network error: ${String(e)}`, 'network');
  }
  if (res.status === 401 || res.status === 403) throw new CarrierError(`${label}: invalid credentials`, 'auth');
  if (res.status === 429) throw new CarrierError(`${label}: rate limited`, 'rate_limited');
  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new CarrierError(`${label}: ${carrierMessage(json) || `HTTP ${res.status}`}`, 'bad_response');
  if (json === null) throw new CarrierError(`${label}: unexpected response`, 'bad_response');
  return json;
}

/** Best-effort human message from a carrier error body ({message}, {errors: {field: [msg]}}, ...). */
export function carrierMessage(body: unknown): string {
  if (!isRecord(body)) return '';
  const parts: string[] = [];
  if (str(body.message)) parts.push(str(body.message));
  if (isRecord(body.errors)) {
    for (const v of Object.values(body.errors)) parts.push(Array.isArray(v) ? v.map(str).join(', ') : str(v));
  }
  return parts.filter(Boolean).join(' — ').slice(0, 300);
}

export interface UploadContext {
  baseUrl: string;
  fetchFn: FetchFn;
}

/** POST {base}/v1/parcels/ with a one-item array; the answer is keyed by order_id. */
export async function yalidineCreateParcel(d: ParcelDraft, creds: YalidineCredentials, { baseUrl, fetchFn }: UploadContext): Promise<string> {
  if (d.stopDesk) throw new CarrierError('stopdesk_unsupported', 'bad_response');
  const { first, last } = splitName(d.customerName);
  const body = [
    {
      order_id: d.reference,
      from_wilaya_name: wilayaName(d.originWilayaCode, 'fr'),
      firstname: first,
      familyname: last,
      contact_phone: localPhone(d.phone) ?? d.phone,
      address: d.address,
      to_commune_name: d.communeName,
      to_wilaya_name: wilayaName(d.wilayaCode, 'fr'),
      product_list: d.products,
      price: Math.round(d.codAmount),
      do_insurance: false,
      declared_value: Math.round(d.codAmount),
      length: 0,
      width: 0,
      height: 0,
      weight: 1,
      // The COD amount already includes the delivery fee the customer pays.
      freeshipping: true,
      is_stopdesk: false,
      has_exchange: false,
    },
  ];
  const json = await postJson(fetchFn, `${baseUrl}/v1/parcels/`, { 'X-API-ID': creds.apiId, 'X-API-TOKEN': creds.apiToken }, body, 'Yalidine');
  const row = isRecord(json) ? json[d.reference] : null;
  if (!isRecord(row)) throw new CarrierError('Yalidine: unexpected response', 'bad_response');
  const tracking = str(row.tracking);
  if (row.success === false || !tracking) throw new CarrierError(`Yalidine: ${str(row.message) || 'parcel refused'}`, 'bad_response');
  return tracking;
}

/** The carrier does not know this commune; `options` are its own names for the wilaya. */
export class CommuneNotFoundError extends CarrierError {
  constructor(readonly options: string[]) {
    super('commune_not_found', 'bad_response');
    this.name = 'CommuneNotFoundError';
  }
}

const squashName = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** The carrier's exact spelling for a commune typed by the merchant, or null. */
export function matchCommune(input: string | undefined, names: readonly string[]): string | null {
  const q = squashName(input ?? '');
  if (!q) return null;
  const exact = names.find((n) => squashName(n) === q);
  if (exact) return exact;
  const partial = names.filter((n) => {
    const k = squashName(n);
    return k.length >= 3 && (k.includes(q) || q.includes(k));
  });
  return partial.length === 1 ? (partial[0] ?? null) : null;
}

/** Commune names EcoTrack accepts for a wilaya (GET /api/v1/get/communes). */
export async function ecotrackCommunes(wilayaCode: number, creds: EcotrackCredentials, { baseUrl, fetchFn }: UploadContext): Promise<string[]> {
  const body = await requestJson(fetchFn, `${baseUrl}/api/v1/get/communes?wilaya_id=${wilayaCode}`, { headers: { Authorization: `Bearer ${creds.apiToken}` } }, 'EcoTrack');
  const rows = Array.isArray(body) ? body : isRecord(body) && Array.isArray(body.data) ? body.data : [];
  return rows
    .filter(isRecord)
    .filter((r) => r.is_active === undefined || Number(r.is_active) === 1)
    .map((r) => str(r.nom))
    .filter(Boolean);
}

/** POST {base}/api/v1/create/order (Bearer token). type 1 = delivery. */
export async function ecotrackCreateParcel(d: ParcelDraft, creds: EcotrackCredentials, ctx: UploadContext): Promise<string> {
  const { baseUrl, fetchFn } = ctx;
  const names = await ecotrackCommunes(d.wilayaCode, creds, ctx);
  const commune = names.length > 0 ? matchCommune(d.communeName, names) : d.communeName;
  if (!commune) throw new CommuneNotFoundError(names);
  const body = {
    reference: d.reference,
    nom_client: d.customerName,
    telephone: localPhone(d.phone) ?? d.phone,
    adresse: d.address,
    commune,
    code_wilaya: d.wilayaCode,
    montant: Math.round(d.codAmount),
    produit: d.products,
    remarque: d.note ?? '',
    type: 1,
    stop_desk: d.stopDesk ? 1 : 0,
  };
  const json = await postJson(fetchFn, `${baseUrl}/api/v1/create/order`, { Authorization: `Bearer ${creds.apiToken}` }, body, 'EcoTrack');
  const tracking = isRecord(json) ? str(json.tracking) : '';
  if (!tracking) throw new CarrierError(`EcoTrack: ${carrierMessage(json) || 'order refused'}`, 'bad_response');
  return tracking;
}

/** Creates the parcel on the right platform and returns its tracking number. */
export async function createParcel(platform: PlatformId, d: ParcelDraft, creds: unknown, ctx: UploadContext): Promise<string> {
  if (platform === 'yalidine') return yalidineCreateParcel(d, creds as YalidineCredentials, ctx);
  if (platform === 'ecotrack') return ecotrackCreateParcel(d, creds as EcotrackCredentials, ctx);
  throw new CarrierError(`upload not supported for ${platform}`, 'bad_response');
}
