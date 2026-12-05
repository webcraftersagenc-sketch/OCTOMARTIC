/** Pure stock rules shared by Convex (enforced) and the dashboard (display, CSV import preview). */

export const MOVEMENT_REASONS = ['initial', 'restock', 'adjust', 'order', 'return', 'import', 'damaged'] as const;
export type MovementReason = (typeof MOVEMENT_REASONS)[number];

export type StockLevel = 'ok' | 'low' | 'out';

export const MAX_QUANTITY = 1_000_000;
export const DEFAULT_LOW_STOCK = 5;

export function stockLevel(quantity: number, lowStockAt: number): StockLevel {
  if (quantity <= 0) return 'out';
  if (quantity <= lowStockAt) return 'low';
  return 'ok';
}

/** SKUs are compared case-insensitively and without surrounding spaces. Empty means "no SKU". */
export function normalizeSku(raw: string | undefined): string | undefined {
  const s = raw?.trim().toUpperCase().replace(/\s+/g, '-');
  return s ? s : undefined;
}

export interface ProductInput {
  name: string;
  sku?: string;
  category?: string;
  buyPrice: number;
  sellPrice: number;
  lowStockAt: number;
}

export type ProductError = 'name_required' | 'sku_invalid' | 'price_invalid' | 'threshold_invalid';

/** Cleans a product form and returns the first problem, if any. */
export function validateProduct(input: ProductInput): { ok: true; value: ProductInput } | { ok: false; error: ProductError } {
  const name = input.name.trim().slice(0, 200);
  if (!name) return { ok: false, error: 'name_required' };
  const sku = normalizeSku(input.sku);
  if (sku && !/^[A-Z0-9._/-]{1,64}$/.test(sku)) return { ok: false, error: 'sku_invalid' };
  const prices = [input.buyPrice, input.sellPrice];
  if (prices.some((p) => !Number.isFinite(p) || p < 0 || p > 100_000_000)) return { ok: false, error: 'price_invalid' };
  if (!Number.isInteger(input.lowStockAt) || input.lowStockAt < 0 || input.lowStockAt > MAX_QUANTITY) return { ok: false, error: 'threshold_invalid' };
  const category = input.category?.trim().slice(0, 60) || undefined;
  return { ok: true, value: { name, sku, category, buyPrice: input.buyPrice, sellPrice: input.sellPrice, lowStockAt: input.lowStockAt } };
}

/** New quantity after a change, or null if it would go negative or past the limit. */
export function applyDelta(quantity: number, delta: number): number | null {
  if (!Number.isInteger(delta)) return null;
  const next = quantity + delta;
  return next < 0 || next > MAX_QUANTITY ? null : next;
}

/** Splits one CSV line, honouring double-quoted fields. Accepts comma or semicolon separators. */
function splitCsvLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      out.push(cur);
      cur = '';
    } else cur += c;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

export interface ImportRow extends ProductInput {
  quantity: number;
}

const HEADERS: Record<string, keyof ImportRow> = {
  name: 'name', nom: 'name', 'اسم': 'name', 'المنتج': 'name', product: 'name', produit: 'name',
  sku: 'sku', ref: 'sku', reference: 'sku', 'référence': 'sku', 'المرجع': 'sku',
  category: 'category', 'catégorie': 'category', categorie: 'category', 'الفئة': 'category',
  quantity: 'quantity', qty: 'quantity', 'quantité': 'quantity', quantite: 'quantity', stock: 'quantity', 'الكمية': 'quantity',
  buyprice: 'buyPrice', cost: 'buyPrice', 'prix_achat': 'buyPrice', 'سعر_الشراء': 'buyPrice',
  sellprice: 'sellPrice', price: 'sellPrice', prix: 'sellPrice', 'prix_vente': 'sellPrice', 'سعر_البيع': 'sellPrice',
  lowstock: 'lowStockAt', 'seuil': 'lowStockAt', 'حد_التنبيه': 'lowStockAt',
};

export const CSV_TEMPLATE = 'name,sku,category,quantity,buyPrice,sellPrice,lowStock\n';

/**
 * Parses a products CSV (header row required). Returns valid rows and the 1-based
 * line numbers of rows that were skipped.
 */
export function parseProductsCsv(text: string): { rows: ImportRow[]; skipped: number[] } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  const first = lines[0];
  if (!first) return { rows: [], skipped: [] };
  const sep = first.split(';').length > first.split(',').length ? ';' : ',';
  const cols = splitCsvLine(first, sep).map((h) => {
    const key = h.toLowerCase().replace(/[\s-]+/g, '_');
    return HEADERS[key] ?? HEADERS[key.replace(/_/g, '')];
  });
  const rows: ImportRow[] = [];
  const skipped: number[] = [];
  lines.slice(1).forEach((line, i) => {
    const cells = splitCsvLine(line, sep);
    const get = (k: keyof ImportRow) => {
      const idx = cols.indexOf(k);
      return idx >= 0 ? (cells[idx] ?? '') : '';
    };
    const num = (s: string, fallback: number) => (s === '' ? fallback : Number(s.replace(/\s/g, '').replace(',', '.')));
    const quantity = num(get('quantity'), 0);
    const checked = validateProduct({
      name: get('name'),
      sku: get('sku'),
      category: get('category'),
      buyPrice: num(get('buyPrice'), 0),
      sellPrice: num(get('sellPrice'), 0),
      lowStockAt: num(get('lowStockAt'), DEFAULT_LOW_STOCK),
    });
    if (!checked.ok || !Number.isInteger(quantity) || quantity < 0 || quantity > MAX_QUANTITY) skipped.push(i + 2);
    else rows.push({ ...checked.value, quantity });
  });
  return { rows, skipped };
}

function csvCell(v: string | number | undefined): string {
  const s = v === undefined ? '' : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function productsToCsv(rows: readonly (ProductInput & { quantity: number })[]): string {
  return (
    CSV_TEMPLATE +
    rows.map((r) => [r.name, r.sku, r.category, r.quantity, r.buyPrice, r.sellPrice, r.lowStockAt].map(csvCell).join(',')).join('\n')
  );
}
