import { v } from 'convex/values';

export const roleV = v.union(v.literal('owner'), v.literal('manager'), v.literal('agent'));

export const confirmationStatusV = v.union(
  v.literal('new'),
  v.literal('pending'),
  v.literal('confirmed'),
  v.literal('cancelled'),
  v.literal('no_answer'),
  v.literal('postponed'),
);

export const shippingStatusV = v.union(
  v.literal('not_shipped'),
  v.literal('shipped'),
  v.literal('in_transit'),
  v.literal('out_for_delivery'),
  v.literal('delivered'),
  v.literal('returned'),
  v.literal('failed'),
);

export const callOutcomeV = v.union(
  v.literal('confirmed'),
  v.literal('cancelled'),
  v.literal('no_answer'),
  v.literal('postponed'),
  v.literal('busy'),
  v.literal('wrong_number'),
);

export const deliveryTypeV = v.union(v.literal('home'), v.literal('stopdesk'));
export const localeV = v.union(v.literal('ar'), v.literal('fr'), v.literal('en'));
/** A delivery company id from shared/carriers/catalog.ts; checked with isCarrierId in each function. */
export const carrierV = v.string();
export const orderSourceV = v.union(
  v.literal('shopify'),
  v.literal('google_sheets'),
  v.literal('facebook_leads'),
  v.literal('manual'),
  /** Parcels imported from a delivery company account. */
  v.literal('carrier'),
);

/** AES-256-GCM ciphertext; keyVersion allows key rotation. */
export const encryptedV = v.object({
  iv: v.string(),
  ciphertext: v.string(),
  keyVersion: v.number(),
});
