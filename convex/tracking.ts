import { paginationOptsValidator } from 'convex/server';
import { v } from 'convex/values';
import { decryptString } from '../shared/crypto';
import { isCarrierId } from '../shared/carriers/catalog';
import { getCarrier } from '../shared/carriers/registry';
import { CarrierError } from '../shared/carriers/types';
import { failureBackoff, STALLED_AFTER_MS, TERMINAL_SHIPPING, trackingInterval } from '../shared/scheduling';
import type { ShippingStatus } from '../shared/statuses';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx } from './_generated/server';
import { appError, getOwned, requireMember } from './lib/access';
import { requireEnv } from './lib/env';
import { carrierV, shippingStatusV } from './validators';

const POLL_BATCH = 25;

/** Creates the order's shipment, marks it shipped and starts tracking. One shipment per order. */
export async function insertShipment(
  ctx: MutationCtx,
  args: {
    merchantId: Id<'merchants'>;
    userId: Id<'users'>;
    order: Doc<'orders'>;
    carrier: string;
    trackingId: string;
    source: Doc<'shipments'>['trackingSource'];
  },
): Promise<Id<'shipments'>> {
  const { merchantId, userId, order, trackingId } = args;
  const existing = await ctx.db.query('shipments').withIndex('by_order', (q) => q.eq('orderId', order._id)).first();
  if (existing) throw appError('CONFLICT', 'shipment_exists');
  const now = Date.now();
  const shipmentId = await ctx.db.insert('shipments', {
    merchantId,
    orderId: order._id,
    carrier: args.carrier,
    trackingId,
    trackingSource: args.source,
    status: 'shipped',
    lastStatusChangeAt: now,
    nextCheckAt: now,
    consecutiveFailures: 0,
  });
  await ctx.db.patch(order._id, { shippingStatus: 'shipped' });
  await ctx.db.insert('orderEvents', { merchantId, orderId: order._id, actorId: userId, type: 'tracking_added', data: JSON.stringify({ trackingId, carrier: args.carrier }) });
  await ctx.scheduler.runAfter(0, internal.tracking.pollOne, { shipmentId });
  return shipmentId;
}

/** Manual tracking number entry (phase 1: shipments are created in the carrier's own system). */
export const addTracking = mutation({
  args: { orderId: v.id('orders'), carrier: carrierV, trackingId: v.string() },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    const trackingId = args.trackingId.trim();
    if (!isCarrierId(args.carrier)) throw appError('INVALID_INPUT', 'carrier_unknown');
    // Maystro ids are UUIDs, Procolis uses the merchant's own reference: allow . _ / too.
    if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{2,63}$/.test(trackingId)) throw appError('INVALID_INPUT', 'tracking_invalid');
    if (order.confirmationStatus !== 'confirmed') throw appError('CONFLICT', 'order_not_confirmed');
    return await insertShipment(ctx, { merchantId, userId, order, carrier: args.carrier, trackingId, source: 'manual' });
  },
});

export const list = query({
  args: { paginationOpts: paginationOptsValidator, status: v.optional(shippingStatusV) },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    let q = ctx.db.query('shipments').withIndex('by_merchant', (ix) => ix.eq('merchantId', merchantId)).order('desc');
    if (args.status) {
      const status = args.status;
      q = q.filter((f) => f.eq(f.field('status'), status));
    }
    const page = await q.paginate(args.paginationOpts);
    return {
      ...page,
      page: await Promise.all(
        page.page.map(async (s) => {
          const order = await ctx.db.get(s.orderId);
          return { shipment: s, order };
        }),
      ),
    };
  },
});

export const refresh = mutation({
  args: { shipmentId: v.id('shipments') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx);
    const s = await getOwned(ctx, merchantId, args.shipmentId);
    await ctx.scheduler.runAfter(0, internal.tracking.pollOne, { shipmentId: s._id });
    return null;
  },
});

// ---------------- polling (internal) ----------------

export const due = internalQuery({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query('shipments')
      .withIndex('by_next_check', (q) => q.gt('nextCheckAt', 0).lte('nextCheckAt', args.now))
      .take(POLL_BATCH);
    return rows.map((r) => r._id);
  },
});

export const getForPoll = internalQuery({
  args: { shipmentId: v.id('shipments') },
  handler: async (ctx, args) => {
    const shipment = await ctx.db.get(args.shipmentId);
    if (!shipment) return null;
    const account = await ctx.db
      .query('carrierAccounts')
      .withIndex('by_merchant_carrier', (q) => q.eq('merchantId', shipment.merchantId).eq('carrier', shipment.carrier))
      .unique();
    return { shipment, account };
  },
});

/** Cron entry point: polls every shipment whose nextCheckAt has passed. */
export const pollDue = internalAction({
  args: {},
  handler: async (ctx): Promise<{ polled: number }> => {
    const ids: Id<'shipments'>[] = await ctx.runQuery(internal.tracking.due, { now: Date.now() });
    for (const shipmentId of ids) await ctx.runAction(internal.tracking.pollOne, { shipmentId });
    return { polled: ids.length };
  },
});

export const pollOne = internalAction({
  args: { shipmentId: v.id('shipments') },
  handler: async (ctx, args): Promise<null> => {
    const data: { shipment: Doc<'shipments'>; account: Doc<'carrierAccounts'> | null } | null = await ctx.runQuery(internal.tracking.getForPoll, args);
    if (!data || data.shipment.nextCheckAt === undefined) return null;
    const { shipment, account } = data;
    if (!account || account.status !== 'active') {
      await ctx.runMutation(internal.tracking.recordFailure, { shipmentId: shipment._id, error: 'no_active_credentials' });
      return null;
    }
    const carrier = getCarrier(shipment.carrier);
    if (!carrier) {
      await ctx.runMutation(internal.tracking.recordFailure, { shipmentId: shipment._id, error: 'carrier_unknown' });
      return null;
    }
    try {
      const creds = carrier.adapter.parseCredentials(JSON.parse(await decryptString(account.credentials, requireEnv('ENCRYPTION_KEY'))));
      const result = await carrier.adapter.trackParcel(shipment.trackingId, creds, { baseUrl: carrier.info.baseUrl, fetchFn: fetch });
      await ctx.runMutation(internal.tracking.applyResult, {
        shipmentId: shipment._id,
        rawStatus: result.rawStatus,
        occurredAt: result.occurredAt,
        location: result.location,
      });
    } catch (e) {
      if (e instanceof CarrierError && e.kind === 'auth') await ctx.runMutation(internal.carrierAccounts.markInvalid, { accountId: account._id });
      await ctx.runMutation(internal.tracking.recordFailure, {
        shipmentId: shipment._id,
        error: e instanceof Error ? e.message.slice(0, 300) : 'unknown',
      });
    }
    return null;
  },
});

export const applyResult = internalMutation({
  args: { shipmentId: v.id('shipments'), rawStatus: v.string(), occurredAt: v.optional(v.number()), location: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const shipment = await ctx.db.get(args.shipmentId);
    if (!shipment) return null;
    const now = Date.now();
    const mapped: ShippingStatus | null = getCarrier(shipment.carrier)?.adapter.normalizeStatus(args.rawStatus) ?? null;
    const status = mapped ?? shipment.status; // unknown raw status: keep ours, still record it
    const changed = status !== shipment.status;
    const rawChanged = args.rawStatus !== shipment.rawStatus;
    const interval = trackingInterval(status);

    await ctx.db.patch(shipment._id, {
      rawStatus: args.rawStatus,
      status,
      lastCheckedAt: now,
      consecutiveFailures: 0,
      lastError: mapped ? undefined : `unmapped_status: ${args.rawStatus}`,
      nextCheckAt: interval === null ? undefined : now + interval,
      ...(changed ? { lastStatusChangeAt: now, stalledAlerted: false } : {}),
    });
    if (rawChanged) {
      await ctx.db.insert('shipmentEvents', { shipmentId: shipment._id, rawStatus: args.rawStatus, status, occurredAt: args.occurredAt ?? now, location: args.location });
    }
    if (!changed) return null;

    const order = await ctx.db.get(shipment.orderId);
    if (!order) return null;
    await ctx.db.patch(order._id, { shippingStatus: status });
    await ctx.db.insert('orderEvents', { merchantId: order.merchantId, orderId: order._id, type: 'shipping_status', data: JSON.stringify({ from: shipment.status, to: status, raw: args.rawStatus }) });

    if (status === 'returned' || status === 'failed') {
      await ctx.db.insert('alerts', { merchantId: order.merchantId, shipmentId: shipment._id, orderId: order._id, type: status });
    }
    if (order.customerId && (status === 'delivered' || status === 'returned')) {
      const c = await ctx.db.get(order.customerId);
      if (c) await ctx.db.patch(c._id, status === 'delivered' ? { deliveredCount: c.deliveredCount + 1 } : { returnedCount: c.returnedCount + 1 });
    }
    if (status === 'out_for_delivery' && order.customer.phone) {
      await ctx.scheduler.runAfter(0, internal.notifications.send, {
        merchantId: order.merchantId,
        orderId: order._id,
        to: order.customer.phone,
        template: 'out_for_delivery',
        params: { order: order.externalName, total: String(order.total) },
      });
    }
    return null;
  },
});

export const recordFailure = internalMutation({
  args: { shipmentId: v.id('shipments'), error: v.string() },
  handler: async (ctx, args) => {
    const s = await ctx.db.get(args.shipmentId);
    if (!s) return null;
    const failures = s.consecutiveFailures + 1;
    await ctx.db.patch(s._id, { consecutiveFailures: failures, lastError: args.error, lastCheckedAt: Date.now(), nextCheckAt: Date.now() + failureBackoff(failures) });
    return null;
  },
});

/** Cron: flag shipments whose status hasn't changed for STALLED_AFTER_MS ("lost" orders). */
export const flagStalled = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - STALLED_AFTER_MS;
    const statuses: ShippingStatus[] = ['shipped', 'in_transit', 'out_for_delivery', 'failed'];
    let flagged = 0;
    for (const status of statuses) {
      if (TERMINAL_SHIPPING.has(status)) continue;
      const rows: Doc<'shipments'>[] = await ctx.db
        .query('shipments')
        .withIndex('by_status_change', (q) => q.eq('status', status).lt('lastStatusChangeAt', cutoff))
        .take(200);
      for (const s of rows) {
        if (s.stalledAlerted) continue;
        await ctx.db.insert('alerts', { merchantId: s.merchantId, shipmentId: s._id, orderId: s.orderId, type: 'stalled' });
        await ctx.db.patch(s._id, { stalledAlerted: true });
        flagged++;
      }
    }
    return { flagged };
  },
});
