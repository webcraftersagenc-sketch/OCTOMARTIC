/**
 * Reading the parcels a merchant already has at a delivery company, so their history
 * shows up in Tawsill even when the parcels were created in the carrier's own dashboard.
 */
import { isRecord, parseDate, requestJson, str } from './http';
import type { EcotrackCredentials } from './platforms/ecotrack';
import type { FetchFn, PlatformId } from './types';

export const IMPORT_PLATFORMS: readonly PlatformId[] = ['ecotrack'];

export function canImport(platform: PlatformId): boolean {
  return IMPORT_PLATFORMS.includes(platform);
}

export interface ImportedParcel {
  tracking: string;
  reference?: string;
  customerName: string;
  phone: string;
  address: string;
  wilayaCode?: number;
  stopDesk: boolean;
  /** Amount collected from the customer. */
  amount: number;
  /** What the carrier charges the merchant for delivery. */
  carrierFee: number;
  products: string;
  createdAt: number;
  updatedAt: number;
  rawStatus: string;
}

const num = (v: unknown) => {
  const n = Number(str(v));
  return Number.isFinite(n) ? n : 0;
};

/** Maps one row of EcoTrack's GET /api/v1/get/orders. Returns null for rows without a tracking number. */
export function parseEcotrackOrder(row: unknown): ImportedParcel | null {
  if (!isRecord(row)) return null;
  const tracking = str(row.tracking).trim();
  if (!tracking) return null;
  const wilaya = num(row.wilaya_id);
  const createdAt = parseDate(str(row.created_at)) ?? 0;
  return {
    tracking,
    reference: str(row.reference).trim() || undefined,
    customerName: str(row.client).trim() || tracking,
    phone: str(row.phone).trim(),
    address: str(row.adresse).trim(),
    wilayaCode: wilaya >= 1 && wilaya <= 69 ? wilaya : undefined,
    stopDesk: num(row.stop_desk) === 1,
    amount: Math.round(num(row.montant)),
    carrierFee: Math.round(num(row.tarif_prestation)),
    products: str(row.products).trim().slice(0, 200),
    createdAt,
    updatedAt: parseDate(str(row.last_updated_at)) ?? createdAt,
    rawStatus: str(row.status).trim() || str(row.global_status).trim(),
  };
}

/** All parcels of the account, newest pages first, capped at `maxPages` × 40. */
export async function ecotrackListParcels(
  creds: EcotrackCredentials,
  { baseUrl, fetchFn }: { baseUrl: string; fetchFn: FetchFn },
  maxPages = 10,
): Promise<ImportedParcel[]> {
  const out: ImportedParcel[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const body = await requestJson(fetchFn, `${baseUrl}/api/v1/get/orders?page=${page}`, { headers: { Authorization: `Bearer ${creds.apiToken}` } }, 'EcoTrack');
    const rows = isRecord(body) && Array.isArray(body.data) ? body.data : [];
    for (const r of rows) {
      const p = parseEcotrackOrder(r);
      if (p) out.push(p);
    }
    const last = isRecord(body) ? num(body.last_page) : 0;
    if (rows.length === 0 || page >= last) break;
  }
  return out;
}
