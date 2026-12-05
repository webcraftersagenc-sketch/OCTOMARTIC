import { describe, expect, it } from 'vitest';
import { mapShopifyOrder, shopifyOrderSchema } from './order';

const payload = {
  id: 5550001112223,
  name: '#1042',
  updated_at: '2026-12-05T10:00:00+01:00',
  phone: null,
  total_price: '5400.00',
  customer: { first_name: 'Amine', last_name: 'B', phone: '+213661000000' },
  shipping_address: {
    first_name: 'Amine',
    last_name: 'Belkacem',
    phone: '0551 23 45 67',
    address1: 'Cité 200 logements',
    address2: 'Bt 4',
    city: 'Bab Ezzouar',
    province: '16 - Alger',
  },
  shipping_lines: [{ title: 'Livraison Stop Desk', price: '400.00' }],
  line_items: [
    { id: 1, title: 'Montre', variant_title: 'Noir', sku: 'W-1', quantity: 2, price: '2500.00' },
  ],
  note_attributes: [],
  extra_field_we_ignore: { deep: true },
};

describe('mapShopifyOrder', () => {
  it('maps a typical order', () => {
    const d = mapShopifyOrder(shopifyOrderSchema.parse(payload));
    expect(d).toMatchObject({
      externalId: '5550001112223',
      externalName: '#1042',
      customerName: 'Amine Belkacem',
      phoneRaw: '0551 23 45 67',
      wilayaCode: 16,
      communeName: 'Bab Ezzouar',
      addressLine: 'Cité 200 logements Bt 4',
      deliveryType: 'stopdesk',
      shippingFee: 400,
      total: 5400,
    });
    expect(d.items).toEqual([{ externalLineId: '1', title: 'Montre', variant: 'Noir', sku: 'W-1', quantity: 2, unitPrice: 2500 }]);
    expect(d.sourceUpdatedAt).toBe(Date.parse('2026-12-05T10:00:00+01:00'));
  });

  it('falls back to note_attributes used by COD form apps', () => {
    const d = mapShopifyOrder(
      shopifyOrderSchema.parse({
        id: '9',
        name: '#9',
        line_items: [],
        note_attributes: [
          { name: 'الاسم', value: 'سارة' },
          { name: 'Phone', value: '0770112233' },
          { name: 'Wilaya', value: 'Sétif' },
          { name: 'Commune', value: 'El Eulma' },
          { name: 'Address', value: 'حي 500 مسكن' },
        ],
      }),
    );
    expect(d).toMatchObject({
      customerName: 'سارة',
      phoneRaw: '0770112233',
      wilayaCode: 19,
      communeName: 'El Eulma',
      addressLine: 'حي 500 مسكن',
      deliveryType: 'home',
      total: 0,
    });
  });

  it('rejects payloads without an id', () => {
    expect(shopifyOrderSchema.safeParse({ name: 'x' }).success).toBe(false);
  });
});
