import { v } from 'convex/values';
import { normalizeAlgerianPhone } from '../../shared/phone';
import type { OrderDraft } from '../../shared/orderDraft';
import type { Id } from '../_generated/dataModel';
import { internalMutation, type MutationCtx } from '../_generated/server';
import { deliveryTypeV, orderSourceV } from '../validators';

export const orderDraftV = v.object({
  externalId: v.string(),
  externalName: v.string(),
  sourceUpdatedAt: v.number(),
  customerName: v.string(),
  phoneRaw: v.string(),
  wilayaCode: v.optional(v.number()),
  communeName: v.optional(v.string()),
  addressLine: v.string(),
  deliveryType: deliveryTypeV,
  items: v.array(
    v.object({
      externalLineId: v.string(),
      title: v.string(),
      variant: v.optional(v.string()),
      sku: v.optional(v.string()),
      quantity: v.number(),
      unitPrice: v.number(),
    }),
  ),
  shippingFee: v.number(),
  total: v.number(),
  note: v.optional(v.string()),
});

async function upsertCustomer(ctx: MutationCtx, merchantId: Id<'merchants'>, phone: string, name: string) {
  const existing = await ctx.db
    .query('customers')
    .withIndex('by_merchant_phone', (q) => q.eq('merchantId', merchantId).eq('phone', phone))
    .unique();
  if (existing) {
    await ctx.db.patch(existing._id, { ordersCount: existing.ordersCount + 1 });
    return existing._id;
  }
  return ctx.db.insert('customers', {
    merchantId,
    phone,
    name,
    ordersCount: 1,
    deliveredCount: 0,
    returnedCount: 0,
    blocked: false,
    tags: [],
  });
}

const OPEN_STATUSES = new Set(['new', 'pending', 'no_answer', 'postponed']);
const DUPLICATE_WINDOW_MS = 7 * 86_400_000;

/** Duplicate: same phone has another open order from the last 7 days. Blocked: customer is on the block list. */
async function riskFor(ctx: MutationCtx, merchantId: Id<'merchants'>, phone: string) {
  const flags: ('duplicate' | 'blocked')[] = [];
  const since = Date.now() - DUPLICATE_WINDOW_MS;
  const recent = await ctx.db
    .query('orders')
    .withIndex('by_merchant_phone', (q) => q.eq('merchantId', merchantId).eq('customer.phone', phone))
    .order('desc')
    .take(20);
  const dup = recent.find((o) => o._creationTime >= since && OPEN_STATUSES.has(o.confirmationStatus));
  if (dup) flags.push('duplicate');
  const customer = await ctx.db
    .query('customers')
    .withIndex('by_merchant_phone', (q) => q.eq('merchantId', merchantId).eq('phone', phone))
    .unique();
  if (customer?.blocked) flags.push('blocked');
  return { flags, duplicateOf: dup?._id };
}

export type IngestResult = { status: 'created' | 'updated' | 'stale' | 'kept_local_edits'; orderId: Id<'orders'> };

/**
 * Idempotent order upsert shared by every source. The (merchant, source, externalId)
 * triple is the external key, so replayed webhooks never duplicate orders.
 */
export async function ingestOrderDraft(
  ctx: MutationCtx,
  args: { merchantId: Id<'merchants'>; source: 'shopify' | 'google_sheets' | 'facebook_leads' | 'manual'; storeId?: Id<'shopifyStores'>; draft: OrderDraft; actorId?: Id<'users'> },
): Promise<IngestResult> {
  const { merchantId, source, draft } = args;
  const phone = normalizeAlgerianPhone(draft.phoneRaw);
  const customer = { name: draft.customerName, phone: phone.ok ? phone.e164 : undefined, phoneRaw: draft.phoneRaw, phoneValid: phone.ok };
  const fields = {
    externalName: draft.externalName,
    sourceUpdatedAt: draft.sourceUpdatedAt,
    customer,
    wilayaCode: draft.wilayaCode,
    communeName: draft.communeName,
    addressLine: draft.addressLine,
    deliveryType: draft.deliveryType,
    note: draft.note,
    items: draft.items,
    shippingFee: draft.shippingFee,
    total: draft.total,
  };

  const existing = await ctx.db
    .query('orders')
    .withIndex('by_merchant_external', (q) => q.eq('merchantId', merchantId).eq('source', source).eq('externalId', draft.externalId))
    .unique();

  if (existing) {
    if (draft.sourceUpdatedAt <= existing.sourceUpdatedAt) return { status: 'stale', orderId: existing._id };
    // Once an agent has worked on the order, local edits win; we only record the upstream change.
    if (existing.confirmationStatus !== 'new' || existing.callAttempts > 0) {
      await ctx.db.patch(existing._id, { sourceUpdatedAt: draft.sourceUpdatedAt });
      await ctx.db.insert('orderEvents', { merchantId, orderId: existing._id, type: 'source_updated_ignored', data: JSON.stringify({ source }) });
      return { status: 'kept_local_edits', orderId: existing._id };
    }
    await ctx.db.patch(existing._id, fields);
    await ctx.db.insert('orderEvents', { merchantId, orderId: existing._id, type: 'source_updated', data: JSON.stringify({ source }) });
    return { status: 'updated', orderId: existing._id };
  }

  const risk = phone.ok ? await riskFor(ctx, merchantId, phone.e164) : { flags: [], duplicateOf: undefined };
  const customerId = phone.ok ? await upsertCustomer(ctx, merchantId, phone.e164, draft.customerName) : undefined;
  const orderId = await ctx.db.insert('orders', {
    merchantId,
    source,
    storeId: args.storeId,
    externalId: draft.externalId,
    customerId,
    ...fields,
    confirmationStatus: 'new',
    shippingStatus: 'not_shipped',
    callAttempts: 0,
    nextCallAt: Date.now(),
    ...(risk.flags.length > 0 ? { flags: risk.flags } : {}),
    ...(risk.duplicateOf ? { duplicateOf: risk.duplicateOf } : {}),
  });
  await ctx.db.insert('orderEvents', { merchantId, orderId, actorId: args.actorId, type: 'created', data: JSON.stringify({ source }) });
  const merchant = await ctx.db.get(merchantId);
  if (merchant) await ctx.db.patch(merchantId, { ordersUsed: merchant.ordersUsed + 1 });
  return { status: 'created', orderId };
}

export const ingest = internalMutation({
  args: {
    merchantId: v.id('merchants'),
    source: orderSourceV,
    storeId: v.optional(v.id('shopifyStores')),
    draft: orderDraftV,
  },
  handler: async (ctx, args) => ingestOrderDraft(ctx, args),
});
