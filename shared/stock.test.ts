import { describe, expect, it } from 'vitest';
import { applyDelta, normalizeSku, parseProductsCsv, productsToCsv, stockLevel, validateProduct } from './stock';

describe('stock rules', () => {
  it('classifies stock levels', () => {
    expect(stockLevel(0, 5)).toBe('out');
    expect(stockLevel(5, 5)).toBe('low');
    expect(stockLevel(6, 5)).toBe('ok');
  });

  it('never lets stock go negative', () => {
    expect(applyDelta(3, -3)).toBe(0);
    expect(applyDelta(3, -4)).toBeNull();
    expect(applyDelta(3, 1.5)).toBeNull();
  });

  it('normalizes SKUs', () => {
    expect(normalizeSku('  ab 12 ')).toBe('AB-12');
    expect(normalizeSku('  ')).toBeUndefined();
  });

  it('validates products', () => {
    expect(validateProduct({ name: ' ', buyPrice: 0, sellPrice: 0, lowStockAt: 5 })).toEqual({ ok: false, error: 'name_required' });
    expect(validateProduct({ name: 'A', buyPrice: -1, sellPrice: 0, lowStockAt: 5 })).toEqual({ ok: false, error: 'price_invalid' });
    expect(validateProduct({ name: 'A', sku: 'x@y', buyPrice: 1, sellPrice: 2, lowStockAt: 5 })).toEqual({ ok: false, error: 'sku_invalid' });
  });

  it('parses CSV with French or Arabic headers, quotes and semicolons', () => {
    const csv = '﻿nom;référence;quantité;prix\n"Montre, classique";w-1;10;3500\n;x;1;1\nSac;s1;-2;100\n';
    const { rows, skipped } = parseProductsCsv(csv);
    expect(rows).toEqual([{ name: 'Montre, classique', sku: 'W-1', category: undefined, buyPrice: 0, sellPrice: 3500, lowStockAt: 5, quantity: 10 }]);
    expect(skipped).toEqual([3, 4]);
    expect(parseProductsCsv('اسم,الكمية\nساعة,4').rows[0]?.quantity).toBe(4);
  });

  it('round-trips through CSV export', () => {
    const rows = [{ name: 'Montre "Pro"', sku: 'W-1', category: 'Watches', quantity: 3, buyPrice: 1000, sellPrice: 2500, lowStockAt: 2 }];
    expect(parseProductsCsv(productsToCsv(rows)).rows).toEqual(rows);
  });
});
