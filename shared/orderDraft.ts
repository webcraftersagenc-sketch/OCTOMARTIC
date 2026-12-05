import type { DeliveryType } from './statuses';

/** Source-agnostic order shape every channel (Shopify, Sheets, manual…) is mapped into. */
export interface OrderDraft {
  externalId: string;
  externalName: string;
  sourceUpdatedAt: number;
  customerName: string;
  phoneRaw: string;
  wilayaCode?: number;
  communeName?: string;
  addressLine: string;
  deliveryType: DeliveryType;
  items: {
    externalLineId: string;
    title: string;
    variant?: string;
    sku?: string;
    quantity: number;
    unitPrice: number;
  }[];
  shippingFee: number;
  total: number;
  note?: string;
}

const STOPDESK_PATTERN = /stop\s*-?\s*desk|bureau|agence|point\s+relais|مكتب|نقطة\s+استلام/i;

export function detectDeliveryType(...texts: (string | null | undefined)[]): DeliveryType {
  return texts.some((t) => t && STOPDESK_PATTERN.test(t)) ? 'stopdesk' : 'home';
}

/** Money strings like "2500.00" → whole dinars. */
export function parseDzd(value: string | number | null | undefined): number {
  const n = typeof value === 'number' ? value : Number.parseFloat(value ?? '');
  return Number.isFinite(n) ? Math.round(n) : 0;
}
