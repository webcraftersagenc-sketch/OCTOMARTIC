import { components } from '../_generated/api';
import type { Id, TableNames } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';

/** Documents deleted per mutation run; the caller reschedules until the store is gone. */
export const DELETE_BATCH = 300;

/**
 * Deletes up to DELETE_BATCH documents belonging to a store, children before parents.
 * Returns true once everything, including the store and its owner-only users, is deleted.
 */
export async function deleteStoreBatch(ctx: MutationCtx, merchantId: Id<'merchants'>): Promise<boolean> {
  let budget = DELETE_BATCH;
  const drop = async (ids: Id<TableNames>[]) => {
    for (const id of ids) await ctx.db.delete(id);
    budget -= ids.length;
  };

  // Orders carry their own children (events, call attempts, shipments and their events).
  while (budget > 0) {
    const orders = await ctx.db
      .query('orders')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(10);
    if (orders.length === 0) break;
    for (const order of orders) {
      const orderId = order._id;
      const children: Array<() => Promise<{ _id: Id<TableNames> }[]>> = [
        () => ctx.db.query('orderEvents').withIndex('by_order', (q) => q.eq('orderId', orderId)).take(budget),
        () => ctx.db.query('callAttempts').withIndex('by_order', (q) => q.eq('orderId', orderId)).take(budget),
        () => ctx.db.query('stockMovements').withIndex('by_order', (q) => q.eq('orderId', orderId)).take(budget),
      ];
      for (const next of children) {
        await drop((await next()).map((d) => d._id));
        if (budget <= 0) return false;
      }
      for (const s of await ctx.db.query('shipments').withIndex('by_order', (q) => q.eq('orderId', orderId)).take(10)) {
        const sEvents = await ctx.db.query('shipmentEvents').withIndex('by_shipment', (q) => q.eq('shipmentId', s._id)).take(budget);
        await drop(sEvents.map((d) => d._id));
        if (budget <= 0) return false;
        await drop([s._id]);
      }
      // Delete the order only once all its children are gone (a big order can take several runs).
      const left =
        (await ctx.db.query('orderEvents').withIndex('by_order', (q) => q.eq('orderId', orderId)).first()) ??
        (await ctx.db.query('callAttempts').withIndex('by_order', (q) => q.eq('orderId', orderId)).first()) ??
        (await ctx.db.query('stockMovements').withIndex('by_order', (q) => q.eq('orderId', orderId)).first()) ??
        (await ctx.db.query('shipments').withIndex('by_order', (q) => q.eq('orderId', orderId)).first());
      if (left) return false;
      await drop([orderId]);
      if (budget <= 0) return false;
    }
  }
  if (budget <= 0) return false;

  // Remaining per-store tables, each through an index that starts with merchantId.
  const rest: Array<() => Promise<{ _id: Id<TableNames> }[]>> = [
    () => ctx.db.query('shipments').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('stockMovements').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('callAttempts').withIndex('by_merchant_agent', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('products').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('customers').withIndex('by_merchant_phone', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('sheetSources').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('googleAccounts').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('shopifyStores').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('carrierAccounts').withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('carrierFees').withIndex('by_merchant_carrier', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('alerts').withIndex('by_merchant_unseen', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('notifications').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('invitations').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
    () => ctx.db.query('payments').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget),
  ];
  for (const next of rest) {
    if (budget <= 0) return false;
    const docs = await next();
    await drop(docs.map((d) => d._id));
    if (budget <= 0) return false;
  }

  // Memberships last: remove users who belonged only to this store.
  const memberships = await ctx.db.query('memberships').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(budget);
  for (const m of memberships) {
    await ctx.db.delete(m._id);
    const other = await ctx.db.query('memberships').withIndex('by_user', (q) => q.eq('userId', m.userId)).first();
    if (other) {
      const user = await ctx.db.get(m.userId);
      if (user?.activeMerchantId === merchantId) await ctx.db.patch(user._id, { activeMerchantId: other.merchantId });
    } else {
      await deleteUser(ctx, m.userId);
    }
  }
  if (memberships.length >= budget) return false;

  const merchant = await ctx.db.get(merchantId);
  if (merchant) await ctx.db.delete(merchantId);
  return true;
}

/** Deletes an app user and frees their sign-in email so it can register again. */
export async function deleteUser(ctx: MutationCtx, userId: Id<'users'>): Promise<void> {
  await ctx.runMutation(components.authUsername.public.deleteUsername, { userId });
  for (const r of await ctx.db.query('passwordResets').withIndex('by_user', (q) => q.eq('userId', userId)).take(50)) await ctx.db.delete(r._id);
  for (const c of await ctx.db.query('emailCodes').withIndex('by_user', (q) => q.eq('userId', userId)).take(50)) await ctx.db.delete(c._id);
  const user = await ctx.db.get(userId);
  if (user) await ctx.db.delete(userId);
}
