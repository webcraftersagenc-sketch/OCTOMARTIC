import { z } from 'zod';
import { detectDeliveryType, parseDzd, type OrderDraft } from '../orderDraft';
import { matchWilaya } from '../wilayas';

const money = z.union([z.string(), z.number()]).nullish();
const str = z.string().nullish();

const address = z
  .object({
    first_name: str,
    last_name: str,
    name: str,
    phone: str,
    address1: str,
    address2: str,
    city: str,
    province: str,
    province_code: str,
    zip: str,
  })
  .partial()
  .nullish();

/** Only the fields we use; everything else in Shopify's payload is ignored. */
export const shopifyOrderSchema = z.object({
  id: z.union([z.number(), z.string()]).transform(String),
  name: z.string().default(''),
  updated_at: z.string().nullish(),
  created_at: z.string().nullish(),
  phone: str,
  note: str,
  total_price: money,
  cancelled_at: str,
  customer: z.object({ first_name: str, last_name: str, phone: str }).partial().nullish(),
  shipping_address: address,
  billing_address: address,
  shipping_lines: z.array(z.object({ title: str, code: str, price: money }).partial()).default([]),
  line_items: z
    .array(
      z.object({
        id: z.union([z.number(), z.string()]).transform(String),
        title: z.string().default(''),
        variant_title: str,
        sku: str,
        quantity: z.number().int().nonnegative(),
        price: money,
      }),
    )
    .default([]),
  note_attributes: z.array(z.object({ name: z.string(), value: z.union([z.string(), z.number()]).transform(String) })).default([]),
});
export type ShopifyOrder = z.infer<typeof shopifyOrderSchema>;

const joinName = (...parts: (string | null | undefined)[]) => parts.filter((p) => p && p.trim()).join(' ').trim();

/** Many Algerian COD form apps put fields in note_attributes; look them up by common names. */
function attr(order: ShopifyOrder, ...names: string[]): string | undefined {
  const wanted = names.map((n) => n.toLowerCase());
  return order.note_attributes.find((a) => wanted.includes(a.name.trim().toLowerCase()))?.value?.trim() || undefined;
}

export function mapShopifyOrder(order: ShopifyOrder): OrderDraft {
  const ship = order.shipping_address ?? order.billing_address ?? {};
  const shippingTitle = order.shipping_lines.map((l) => l.title ?? '').join(' ');

  const wilayaText = attr(order, 'wilaya', 'state', 'الولاية', 'province') ?? ship.province ?? ship.province_code ?? ship.city;
  const phoneRaw =
    ship.phone ?? attr(order, 'phone', 'téléphone', 'telephone', 'الهاتف', 'رقم الهاتف') ?? order.phone ?? order.customer?.phone ?? '';
  const customerName =
    joinName(ship.first_name, ship.last_name) ||
    ship.name ||
    attr(order, 'name', 'full name', 'nom', 'الاسم') ||
    joinName(order.customer?.first_name, order.customer?.last_name);

  const updated = Date.parse(order.updated_at ?? order.created_at ?? '');
  return {
    externalId: order.id,
    externalName: order.name || `#${order.id}`,
    sourceUpdatedAt: Number.isFinite(updated) ? updated : 0,
    customerName: customerName || '—',
    phoneRaw: phoneRaw ?? '',
    wilayaCode: matchWilaya(wilayaText),
    communeName: attr(order, 'commune', 'city', 'البلدية') ?? ship.city ?? undefined,
    addressLine: joinName(ship.address1, ship.address2) || attr(order, 'address', 'adresse', 'العنوان') || '',
    deliveryType: detectDeliveryType(shippingTitle, attr(order, 'delivery', 'livraison', 'التوصيل', 'delivery type')),
    items: order.line_items.map((li) => ({
      externalLineId: li.id,
      title: li.title,
      variant: li.variant_title ?? undefined,
      sku: li.sku ?? undefined,
      quantity: li.quantity,
      unitPrice: parseDzd(li.price),
    })),
    shippingFee: order.shipping_lines.reduce((sum, l) => sum + parseDzd(l.price), 0),
    total: parseDzd(order.total_price),
    note: order.note ?? undefined,
  };
}

export const shopifyFulfillmentSchema = z.object({
  order_id: z.union([z.number(), z.string()]).transform(String),
  tracking_number: str,
  tracking_numbers: z.array(z.string()).nullish(),
  tracking_company: str,
});
export type ShopifyFulfillment = z.infer<typeof shopifyFulfillmentSchema>;
