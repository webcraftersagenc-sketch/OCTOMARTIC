import { v } from 'convex/values';
import { normalizeAlgerianPhone } from '../../shared/phone';
import { nextCallAt } from '../../shared/scheduling';
import { WILAYA_COUNT } from '../../shared/wilayas';
import { normalizeSku } from '../../shared/stock';
import { randomToken } from '../../shared/crypto';
import type { Doc, Id } from '../_generated/dataModel';
import { mutation, type MutationCtx } from '../_generated/server';
import { internal } from '../_generated/api';
import { appError, getOwned, requireMember } from '../lib/access';
import { callOutcomeV, deliveryTypeV } from '../validators';
import { deductForOrder } from '../stock';
import { ingestOrderDraft } from './ingest';

const LOCK_MS = 5 * 60_000;

async function logEvent(ctx: MutationCtx, order: Doc<'orders'>, actorId: Id<'users'>, type: string, data: unknown) {
  await ctx.db.insert('orderEvents', { merchantId: order.merchantId, orderId: order._id, actorId, type, data: JSON.stringify(data) });
}

function assertNotLockedByOther(order: Doc<'orders'>, userId: Id<'users'>) {
  if (order.lockedBy && order.lockedBy !== userId && (order.lockedUntil ?? 0) > Date.now()) throw appError('LOCKED', 'order_locked');
}

export const createManual = mutation({
  args: {
    customerName: v.string(),
    phone: v.string(),
    wilayaCode: v.number(),
    communeName: v.optional(v.string()),
    addressLine: v.string(),
    deliveryType: deliveryTypeV,
    product: v.string(),
    /** SKU of a stock product, so confirming the order takes it out of stock. */
    sku: v.optional(v.string()),
    quantity: v.number(),
    unitPrice: v.number(),
    shippingFee: v.number(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx);
    if (!normalizeAlgerianPhone(args.phone).ok) throw appError('INVALID_INPUT', 'phone_invalid');
    if (args.wilayaCode < 1 || args.wilayaCode > WILAYA_COUNT) throw appError('INVALID_INPUT', 'wilaya_invalid');
    if (!Number.isInteger(args.quantity) || args.quantity < 1) throw appError('INVALID_INPUT', 'quantity_invalid');
    if (args.unitPrice < 0 || args.shippingFee < 0) throw appError('INVALID_INPUT', 'price_invalid');
    const sku = normalizeSku(args.sku);
    const id = randomToken(8);
    const result = await ingestOrderDraft(ctx, {
      merchantId,
      source: 'manual',
      actorId: userId,
      draft: {
        externalId: id,
        externalName: `M-${id.slice(0, 6).toUpperCase()}`,
        sourceUpdatedAt: Date.now(),
        customerName: args.customerName.trim(),
        phoneRaw: args.phone,
        wilayaCode: args.wilayaCode,
        communeName: args.communeName?.trim() || undefined,
        addressLine: args.addressLine.trim(),
        deliveryType: args.deliveryType,
        note: args.note?.trim() || undefined,
        items: [
          {
            externalLineId: '1',
            title: args.product.trim(),
            sku,
            quantity: args.quantity,
            unitPrice: Math.round(args.unitPrice),
          },
        ],
        shippingFee: Math.round(args.shippingFee),
        total: Math.round(args.unitPrice) * args.quantity + Math.round(args.shippingFee),
      },
    });
    return result.orderId;
  },
});

/** Locks the order for 5 minutes so two agents don't call the same customer. */
export const claim = mutation({
  args: { orderId: v.id('orders') },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    assertNotLockedByOther(order, userId);
    await ctx.db.patch(order._id, {
      lockedBy: userId,
      lockedUntil: Date.now() + LOCK_MS,
      ...(order.confirmationStatus === 'new' ? { confirmationStatus: 'pending' as const } : {}),
    });
    return null;
  },
});

export const release = mutation({
  args: { orderId: v.id('orders') },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    if (order.lockedBy === userId) await ctx.db.patch(order._id, { lockedBy: undefined, lockedUntil: undefined });
    return null;
  },
});

/** Records a call attempt and moves the order to the matching status. */
export const logCall = mutation({
  args: {
    orderId: v.id('orders'),
    outcome: callOutcomeV,
    note: v.optional(v.string()),
    postponedUntil: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { merchantId, userId, merchant } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    assertNotLockedByOther(order, userId);
    if (order.confirmationStatus === 'confirmed' || order.confirmationStatus === 'cancelled') {
      throw appError('CONFLICT', 'order_already_closed');
    }
    const now = Date.now();
    if (args.outcome === 'postponed' && (!args.postponedUntil || args.postponedUntil <= now)) {
      throw appError('INVALID_INPUT', 'postpone_time_required');
    }
    const note = args.note?.trim().slice(0, 1000) || undefined;
    await ctx.db.insert('callAttempts', {
      merchantId,
      orderId: order._id,
      agentId: userId,
      outcome: args.outcome,
      note,
      postponedUntil: args.outcome === 'postponed' ? args.postponedUntil : undefined,
    });

    const attempts = order.callAttempts + 1;
    let patch: Partial<Doc<'orders'>>;
    switch (args.outcome) {
      case 'confirmed':
        patch = { confirmationStatus: 'confirmed', nextCallAt: undefined };
        break;
      case 'cancelled':
      case 'wrong_number':
        patch = { confirmationStatus: 'cancelled', nextCallAt: undefined };
        break;
      case 'postponed':
        patch = { confirmationStatus: 'postponed', nextCallAt: args.postponedUntil };
        break;
      case 'no_answer':
      case 'busy': {
        // Auto-retry stops after the merchant's max attempts (nextCallAt cleared).
        const next = nextCallAt(now, attempts, merchant.settings);
        patch = { confirmationStatus: 'no_answer', nextCallAt: next ?? undefined };
        break;
      }
    }
    await ctx.db.patch(order._id, { ...patch, callAttempts: attempts, lockedBy: undefined, lockedUntil: undefined });
    await logEvent(ctx, order, userId, 'call', { outcome: args.outcome, attempt: attempts, note });

    if (args.outcome === 'confirmed') await deductForOrder(ctx, order, userId);
    if (args.outcome === 'confirmed' && order.customer.phone) {
      await ctx.scheduler.runAfter(0, internal.notifications.send, {
        merchantId,
        orderId: order._id,
        to: order.customer.phone,
        template: 'order_confirmed',
        params: { order: order.externalName },
      });
    }
    return { attempts, maxReached: patch.confirmationStatus === 'no_answer' && patch.nextCallAt === undefined };
  },
});

/** Edit address / delivery / quantities before shipping. Every change is logged as a diff. */
export const edit = mutation({
  args: {
    orderId: v.id('orders'),
    customerName: v.optional(v.string()),
    phone: v.optional(v.string()),
    wilayaCode: v.optional(v.number()),
    communeName: v.optional(v.string()),
    addressLine: v.optional(v.string()),
    deliveryType: v.optional(deliveryTypeV),
    shippingFee: v.optional(v.number()),
    note: v.optional(v.string()),
    quantities: v.optional(v.array(v.object({ externalLineId: v.string(), quantity: v.number() }))),
  },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    assertNotLockedByOther(order, userId);
    if (order.shippingStatus !== 'not_shipped') throw appError('CONFLICT', 'order_already_shipped');

    const patch: Partial<Doc<'orders'>> = {};
    const diff: Record<string, { from: unknown; to: unknown }> = {};
    const set = <K extends keyof Doc<'orders'>>(key: K, value: Doc<'orders'>[K]) => {
      if (JSON.stringify(order[key]) !== JSON.stringify(value)) {
        patch[key] = value;
        diff[key] = { from: order[key], to: value };
      }
    };

    if (args.customerName !== undefined || args.phone !== undefined) {
      const phoneRaw = args.phone ?? order.customer.phoneRaw;
      const p = normalizeAlgerianPhone(phoneRaw);
      if (args.phone !== undefined && !p.ok) throw appError('INVALID_INPUT', 'phone_invalid');
      set('customer', {
        name: args.customerName?.trim() || order.customer.name,
        phoneRaw,
        phone: p.ok ? p.e164 : undefined,
        phoneValid: p.ok,
      });
    }
    if (args.wilayaCode !== undefined) {
      if (args.wilayaCode < 1 || args.wilayaCode > WILAYA_COUNT) throw appError('INVALID_INPUT', 'wilaya_invalid');
      set('wilayaCode', args.wilayaCode);
    }
    if (args.communeName !== undefined) set('communeName', args.communeName.trim() || undefined);
    if (args.addressLine !== undefined) set('addressLine', args.addressLine.trim());
    if (args.deliveryType !== undefined) set('deliveryType', args.deliveryType);
    if (args.note !== undefined) set('note', args.note.trim() || undefined);
    if (args.shippingFee !== undefined) {
      if (args.shippingFee < 0) throw appError('INVALID_INPUT', 'price_invalid');
      set('shippingFee', Math.round(args.shippingFee));
    }
    let items = order.items;
    if (args.quantities) {
      const byLine = new Map(args.quantities.map((q) => [q.externalLineId, q.quantity]));
      for (const q of args.quantities) {
        if (!Number.isInteger(q.quantity) || q.quantity < 0 || q.quantity > 999) throw appError('INVALID_INPUT', 'quantity_invalid');
      }
      items = order.items.map((it) => ({ ...it, quantity: byLine.get(it.externalLineId) ?? it.quantity })).filter((it) => it.quantity > 0);
      if (items.length === 0) throw appError('INVALID_INPUT', 'order_needs_items');
      set('items', items);
    }
    if (patch.items !== undefined || patch.shippingFee !== undefined) {
      const subtotal = items.reduce((s, it) => s + it.unitPrice * it.quantity, 0);
      set('total', subtotal + (patch.shippingFee ?? order.shippingFee));
    }
    if (Object.keys(patch).length === 0) return { changed: false };
    await ctx.db.patch(order._id, patch);
    await logEvent(ctx, order, userId, 'edited', diff);
    return { changed: true };
  },
});

export const assign = mutation({
  args: { orderIds: v.array(v.id('orders')), userId: v.optional(v.id('users')) },
  handler: async (ctx, args) => {
    const { merchantId, userId: actor } = await requireMember(ctx, 'manager');
    if (args.orderIds.length > 200) throw appError('INVALID_INPUT', 'too_many_orders');
    if (args.userId) {
      const target = args.userId;
      const m = await ctx.db
        .query('memberships')
        .withIndex('by_merchant_user', (q) => q.eq('merchantId', merchantId).eq('userId', target))
        .unique();
      if (!m) throw appError('INVALID_INPUT', 'assignee_not_member');
    }
    for (const id of args.orderIds) {
      const order = await getOwned(ctx, merchantId, id);
      await ctx.db.patch(order._id, { assignedTo: args.userId });
      await logEvent(ctx, order, actor, 'assigned', { to: args.userId ?? null });
    }
    return null;
  },
});

/** Round-robin distribution of unassigned new orders across agents. */
export const distribute = mutation({
  args: {},
  handler: async (ctx) => {
    const { merchantId, userId: actor } = await requireMember(ctx, 'manager');
    const agents = (await ctx.db.query('memberships').withIndex('by_merchant', (q) => q.eq('merchantId', merchantId)).take(500)).filter(
      (m) => m.role === 'agent',
    );
    if (agents.length === 0) throw appError('INVALID_INPUT', 'no_agents');
    const unassigned = await ctx.db
      .query('orders')
      .withIndex('by_merchant_assignee', (q) => q.eq('merchantId', merchantId).eq('assignedTo', undefined).eq('confirmationStatus', 'new'))
      .take(500);
    let i = 0;
    for (const order of unassigned) {
      const agent = agents[i % agents.length];
      if (!agent) break;
      await ctx.db.patch(order._id, { assignedTo: agent.userId });
      await logEvent(ctx, order, actor, 'assigned', { to: agent.userId, mode: 'round_robin' });
      i++;
    }
    return { assigned: i };
  },
});

/** Adds or removes the order's customer from the block list (managers). Future orders get the 'blocked' flag. */
export const setCustomerBlocked = mutation({
  args: { orderId: v.id('orders'), blocked: v.boolean() },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'manager');
    const order = await getOwned(ctx, merchantId, args.orderId);
    if (!order.customerId) throw appError('INVALID_INPUT', 'phone_invalid');
    await ctx.db.patch(order.customerId, { blocked: args.blocked });
    const flags = (order.flags ?? []).filter((f) => f !== 'blocked');
    await ctx.db.patch(order._id, { flags: args.blocked ? [...flags, 'blocked'] : flags });
    await logEvent(ctx, order, userId, args.blocked ? 'customer_blocked' : 'customer_unblocked', {});
    return null;
  },
});
