import { describe, expect, it } from 'vitest';
import { detectMapping, missingRequired, parseCsv, parseSheetUrl, rowsToDrafts, sheetCsvUrl } from './sheets';

describe('google sheets import', () => {
  it('parses sheet links and builds the CSV export URL', () => {
    const ref = parseSheetUrl('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=42');
    expect(ref).toEqual({ id: '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789', gid: '42' });
    expect(ref && sheetCsvUrl(ref)).toBe('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/export?format=csv&gid=42');
    expect(parseSheetUrl('https://example.com/x')).toBeNull();
  });

  it('parses quoted CSV with commas and new lines', () => {
    expect(parseCsv('a,b\r\n"x, y","line1\nline2"\n,\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'line1\nline2'],
    ]);
  });

  it('detects Arabic and French headers', () => {
    const m = detectMapping(['الاسم الكامل', 'رقم الهاتف', 'الولاية', 'البلدية', 'Produit', 'Quantité', 'Prix', 'Livraison']);
    expect(m).toMatchObject({ name: 0, phone: 1, wilaya: 2, commune: 3, product: 4, quantity: 5, price: 6, shipping: 7 });
    expect(missingRequired(m)).toEqual([]);
    expect(missingRequired(detectMapping(['foo', 'Téléphone']))).toEqual(['name']);
  });

  it('turns rows into stable order drafts', () => {
    const m = detectMapping(['Nom', 'Téléphone', 'Wilaya', 'Adresse', 'Produit', 'Qte', 'Total']);
    const rows = [
      ['Amine', '0661 22 33 44', '16 - Alger', 'Bab Ezzouar', 'Montre', '2', '7600'],
      ['', '0550', '', '', '', '', ''],
    ];
    const a = rowsToDrafts(rows, m, 'sheet1');
    const b = rowsToDrafts(rows.slice(), m, 'sheet1');
    expect(a.skipped).toEqual([3]);
    expect(a.drafts).toHaveLength(1);
    expect(a.drafts[0]).toMatchObject({ customerName: 'Amine', wilayaCode: 16, total: 7600, items: [{ title: 'Montre', quantity: 2, unitPrice: 3800 }] });
    expect(a.drafts[0]?.externalId).toBe(b.drafts[0]?.externalId);
  });

  it('uses the sheet order number when there is one', () => {
    const m = detectMapping(['Order ID', 'Name', 'Phone']);
    const { drafts } = rowsToDrafts([['1042', 'Sara', '0770000000']], m, 's');
    expect(drafts[0]).toMatchObject({ externalId: 's:1042', externalName: '#1042' });
  });
});

describe('sheet import options', () => {
  it('merges the variant into the product name and counts rows from the start row', () => {
    const mapping = detectMapping(['Nom', 'Téléphone', 'Produit', 'Taille']);
    const { drafts, skipped } = rowsToDrafts(
      [
        ['Ali', '0551234567', 'T-shirt', 'XL'],
        ['', '', '', ''],
      ],
      mapping,
      'k',
      { firstRow: 5, mergeVariant: true },
    );
    expect(drafts[0]?.items[0]).toMatchObject({ title: 'T-shirt - XL', variant: undefined });
    expect(skipped).toEqual([6]);
    // The order id does not change when the option is toggled.
    expect(rowsToDrafts([['Ali', '0551234567', 'T-shirt', 'XL']], mapping, 'k').drafts[0]?.externalId).toBe(drafts[0]?.externalId);
  });
});
