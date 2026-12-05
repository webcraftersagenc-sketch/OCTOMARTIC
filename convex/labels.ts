import { v } from 'convex/values';
import type { Doc } from './_generated/dataModel';
import { mutation, query } from './_generated/server';
import { appError, getOwned, requireMember } from './lib/access';

const MAX_LABELS = 200;

/**
 * Orders ready for a shipping label: the given ids, or the latest confirmed orders
 * that have not shipped yet. Includes the tracking number when one was added.
 */
export const forPrint = query({
  args: { orderIds: v.optional(v.array(v.id('orders'))) },
  handler: async (ctx, args) => {
    const { merchantId, merchant } = await requireMember(ctx);
    let orders: Doc<'orders'>[];
    if (args.orderIds) {
      if (args.orderIds.length > MAX_LABELS) throw appError('INVALID_INPUT');
      orders = await Promise.all(args.orderIds.map((id) => getOwned(ctx, merchantId, id)));
    } else {
      const confirmed = await ctx.db
        .query('orders')
        .withIndex('by_merchant_confirmation', (q) => q.eq('merchantId', merchantId).eq('confirmationStatus', 'confirmed'))
        .order('desc')
        .take(MAX_LABELS);
      orders = confirmed.filter((o) => o.shippingStatus === 'not_shipped' || o.shippingStatus === 'shipped');
    }
    const rows = await Promise.all(
      orders.map(async (o) => {
        const shipment = await ctx.db
          .query('shipments')
          .withIndex('by_order', (q) => q.eq('orderId', o._id))
          .order('desc')
          .first();
        return {
          _id: o._id,
          _creationTime: o._creationTime,
          name: o.externalName,
          customerName: o.customer.name,
          phone: o.customer.phone ?? o.customer.phoneRaw,
          wilayaCode: o.wilayaCode ?? null,
          communeName: o.communeName ?? null,
          address: o.addressLine,
          deliveryType: o.deliveryType,
          note: o.note ?? null,
          items: o.items.map((i) => ({ title: i.title, variant: i.variant ?? null, quantity: i.quantity })),
          total: o.total,
          carrier: shipment?.carrier ?? null,
          trackingId: shipment?.trackingId ?? null,
          labelPrintedAt: o.labelPrintedAt ?? null,
        };
      }),
    );
    return { storeName: merchant.name, orders: rows };
  },
});

export const markPrinted = mutation({
  args: { orderIds: v.array(v.id('orders')) },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx);
    if (args.orderIds.length > MAX_LABELS) throw appError('INVALID_INPUT');
    const now = Date.now();
    for (const id of args.orderIds) {
      const order = await getOwned(ctx, merchantId, id);
      await ctx.db.patch(order._id, { labelPrintedAt: now });
    }
    return null;
  },
});
