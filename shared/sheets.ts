/**
 * Google Sheets order import without Google keys: the merchant shares the sheet as
 * "anyone with the link can view" and we read its CSV export. Pure functions only.
 */
import { detectDeliveryType, type OrderDraft } from './orderDraft';
import { matchWilaya } from './wilayas';

export interface SheetRef {
  id: string;
  gid: string;
}

/** Accepts any docs.google.com/spreadsheets link; the tab comes from #gid= or ?gid=. */
export function parseSheetUrl(url: string): SheetRef | null {
  const m = /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/.exec(url.trim());
  if (!m?.[1]) return null;
  const gid = /[#&?]gid=(\d+)/.exec(url)?.[1] ?? '0';
  return { id: m[1], gid };
}

export function sheetCsvUrl(ref: SheetRef): string {
  return `https://docs.google.com/spreadsheets/d/${ref.id}/export?format=csv&gid=${ref.gid}`;
}

/** RFC 4180 CSV (quoted fields may contain commas, quotes and newlines). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((s) => s.trim())).filter((r) => r.some((s) => s !== ''));
}

export const SHEET_FIELDS = ['orderId', 'name', 'phone', 'wilaya', 'commune', 'address', 'product', 'variant', 'quantity', 'price', 'total', 'shipping', 'note', 'date'] as const;
export type SheetField = (typeof SHEET_FIELDS)[number];
export type SheetMapping = Partial<Record<SheetField, number>>;

const squash = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[\s_\-.:#()]/g, '');

/** Header words (squashed) per field, Arabic / French / English, as merchants usually write them. */
const SYNONYMS: Record<SheetField, string[]> = {
  orderId: ['orderid', 'id', 'order', 'commande', 'ncommande', 'numerocommande', 'reference', 'ref', 'رقمالطلب', 'رقمالطلبية', 'الطلب'],
  name: ['name', 'fullname', 'customer', 'customername', 'client', 'nom', 'nomcomplet', 'nomclient', 'الاسم', 'الاسمالكامل', 'الزبون', 'اسمالزبون', 'العميل'],
  phone: ['phone', 'phonenumber', 'mobile', 'tel', 'telephone', 'numero', 'الهاتف', 'رقمالهاتف', 'الرقم', 'هاتف'],
  wilaya: ['wilaya', 'state', 'province', 'region', 'الولاية', 'ولاية'],
  commune: ['commune', 'city', 'ville', 'municipality', 'baladia', 'البلدية', 'بلدية', 'المدينة'],
  address: ['address', 'adresse', 'العنوان', 'عنوان'],
  product: ['product', 'products', 'produit', 'item', 'article', 'المنتج', 'منتج', 'السلعة'],
  variant: ['variant', 'variante', 'size', 'taille', 'color', 'couleur', 'المقاس', 'اللون', 'النوع'],
  quantity: ['quantity', 'qty', 'quantite', 'qte', 'الكمية', 'كمية', 'العدد'],
  price: ['price', 'unitprice', 'prix', 'prixunitaire', 'السعر', 'سعر', 'سعرالوحدة'],
  total: ['total', 'totalprice', 'amount', 'montant', 'prixtotal', 'المجموع', 'الإجمالي', 'الاجمالي', 'المبلغ'],
  shipping: ['shipping', 'delivery', 'deliveryfee', 'livraison', 'fraislivraison', 'التوصيل', 'سعرالتوصيل', 'الشحن'],
  note: ['note', 'notes', 'comment', 'remarque', 'ملاحظة', 'ملاحظات'],
  date: ['date', 'createdat', 'orderdate', 'التاريخ', 'تاريخ'],
};

/** Guesses which column holds which field from the header row. */
export function detectMapping(header: readonly string[]): SheetMapping {
  const mapping: SheetMapping = {};
  header.forEach((h, idx) => {
    const key = squash(h);
    if (!key) return;
    for (const field of SHEET_FIELDS) {
      if (mapping[field] !== undefined) continue;
      if (SYNONYMS[field].includes(key)) {
        mapping[field] = idx;
        return;
      }
    }
  });
  return mapping;
}

export function missingRequired(mapping: SheetMapping): SheetField[] {
  return (['name', 'phone'] as const).filter((f) => mapping[f] === undefined);
}

const money = (s: string) => {
  const n = Number(s.replace(/[^\d.,-]/g, '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
};

/** Stable id for a row without an order-number column: same content, same id. */
function contentKey(parts: string[]): string {
  let h = 2166136261;
  for (const ch of parts.join('|')) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(36);
}

export interface SheetRowResult {
  drafts: OrderDraft[];
  /** 1-based sheet row numbers skipped (no name or phone). */
  skipped: number[];
}

/**
 * Turns data rows (header excluded) into order drafts. Rows without a date get a fixed
 * timestamp so re-syncing an unchanged sheet never counts as an update.
 */
export function rowsToDrafts(
  rows: readonly string[][],
  mapping: SheetMapping,
  sheetKey: string,
  opts: { firstRow?: number; mergeVariant?: boolean } = {},
): SheetRowResult {
  const firstRow = opts.firstRow ?? 2;
  const drafts: OrderDraft[] = [];
  const skipped: number[] = [];
  rows.forEach((r, i) => {
    const get = (f: SheetField) => {
      const idx = mapping[f];
      return idx === undefined ? '' : (r[idx] ?? '').trim();
    };
    const name = get('name');
    const phone = get('phone');
    if (!name || !phone) {
      skipped.push(i + firstRow);
      return;
    }
    const qty = Math.max(1, Math.min(999, Math.trunc(Number(get('quantity'))) || 1));
    const shipping = money(get('shipping'));
    const totalCell = money(get('total'));
    const unit = money(get('price')) || (totalCell ? Math.max(0, Math.round((totalCell - shipping) / qty)) : 0);
    const total = totalCell || unit * qty + shipping;
    const variant = get('variant');
    const baseProduct = get('product') || '—';
    // Optionally show "T-shirt - XL" as the product name instead of a separate variant.
    const product = opts.mergeVariant && variant ? `${baseProduct} - ${variant}` : baseProduct;
    const ownId = get('orderId');
    const externalId = `${sheetKey}:${ownId || contentKey([name, phone, baseProduct, variant, String(total), get('date')])}`;
    const address = get('address');
    const commune = get('commune');
    const dateMs = Date.parse(get('date'));
    drafts.push({
      externalId,
      externalName: ownId ? (ownId.startsWith('#') ? ownId : `#${ownId}`) : `S-${externalId.split(':')[1]?.slice(0, 6).toUpperCase() ?? ''}`,
      sourceUpdatedAt: Number.isFinite(dateMs) ? dateMs : 0,
      customerName: name.slice(0, 120),
      phoneRaw: phone,
      wilayaCode: matchWilaya(get('wilaya')) ?? matchWilaya(address),
      communeName: commune || undefined,
      addressLine: (address || commune || get('wilaya')).slice(0, 300),
      deliveryType: detectDeliveryType(address, get('note'), get('shipping')),
      note: get('note').slice(0, 500) || undefined,
      items: [{ externalLineId: '1', title: product.slice(0, 200), variant: opts.mergeVariant ? undefined : variant || undefined, quantity: qty, unitPrice: unit }],
      shippingFee: shipping,
      total,
    });
  });
  return { drafts, skipped };
}
