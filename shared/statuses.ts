export const CONFIRMATION_STATUSES = [
  'new',
  'pending',
  'confirmed',
  'cancelled',
  'no_answer',
  'postponed',
] as const;
export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

/** Statuses a confirmation agent works on; agents see only these orders. */
export const TO_CONFIRM_STATUSES = ['new', 'pending', 'no_answer', 'postponed'] as const satisfies readonly ConfirmationStatus[];
export function isToConfirm(s: ConfirmationStatus): boolean {
  return (TO_CONFIRM_STATUSES as readonly string[]).includes(s);
}

export const SHIPPING_STATUSES = [
  'not_shipped',
  'shipped',
  'in_transit',
  'out_for_delivery',
  'delivered',
  'returned',
  'failed',
] as const;
export type ShippingStatus = (typeof SHIPPING_STATUSES)[number];

export const CALL_OUTCOMES = [
  'confirmed',
  'cancelled',
  'no_answer',
  'postponed',
  'busy',
  'wrong_number',
] as const;
export type CallOutcome = (typeof CALL_OUTCOMES)[number];

export const ROLES = ['owner', 'manager', 'agent'] as const;
export type Role = (typeof ROLES)[number];

export const DELIVERY_TYPES = ['home', 'stopdesk'] as const;
export type DeliveryType = (typeof DELIVERY_TYPES)[number];

export const LOCALES = ['ar', 'fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
