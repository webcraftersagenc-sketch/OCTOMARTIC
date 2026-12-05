import { paginationOptsValidator } from 'convex/server';
import { v } from 'convex/values';
import { normalizeAlgerianPhone } from '../../shared/phone';
import { isToConfirm, TO_CONFIRM_STATUSES } from '../../shared/statuses';
import type { Doc } from '../_generated/dataModel';
import { query } from '../_generated/server';
import { getOwned, requireMember } from '../lib/access';
import { confirmationStatusV } from '../validators';

/** Orders list with optional status / wilaya / assignee filters, newest first. */
export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    status: v.optional(confirmationStatusV),
    wilayaCode: v.optional(v.number()),
    mine: v.optional(v.boolean()),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { merchantId, userId, role } = await requireMember(ctx);
    const { status, wilayaCode } = args;
    // Confirmation agents only see orders that still need a call.
    const agent = role === 'agent';
    if (agent && status && !isToConfirm(status)) return { page: [], isDone: true, continueCursor: '' };
    const base = ctx.db.query('orders');
    let usedWilayaIndex = false;
    let q;
    if (args.mine) {
      q = base.withIndex('by_merchant_assignee', (ix) => {
        const b = ix.eq('merchantId', merchantId).eq('assignedTo', userId);
        return status ? b.eq('confirmationStatus', status) : b;
      });
    } else if (status && wilayaCode !== undefined) {
      usedWilayaIndex = true;
      q = base.withIndex('by_merchant_confirmation_wilaya', (ix) =>
        ix.eq('merchantId', merchantId).eq('confirmationStatus', status).eq('wilayaCode', wilayaCode),
      );
    } else if (status) {
      q = base.withIndex('by_merchant_confirmation', (ix) => ix.eq('merchantId', merchantId).eq('confirmationStatus', status));
    } else {
      q = base.withIndex('by_merchant', (ix) => ix.eq('merchantId', merchantId));
    }
    let ordered = q.order('desc');
    if (agent && !status) ordered = ordered.filter((f) => f.or(...TO_CONFIRM_STATUSES.map((st) => f.eq(f.field('confirmationStatus'), st))));
    if (wilayaCode !== undefined && !usedWilayaIndex) ordered = ordered.filter((f) => f.eq(f.field('wilayaCode'), wilayaCode));

    const search = args.search?.trim();
    if (search) {
      const phone = normalizeAlgerianPhone(search);
      const name = search.startsWith('#') ? search : `#${search}`;
      ordered = ordered.filter((f) =>
        phone.ok ? f.eq(f.field('customer.phone'), phone.e164) : f.or(f.eq(f.field('externalName'), name), f.eq(f.field('externalName'), search)),
      );
    }
    return ordered.paginate(args.paginationOpts);
  },
});

/** The confirmation queue: orders due for a call, oldest due first. */
/** Orders due for a call. `now` comes from the client (minute-rounded) so the result stays reactive over time. */
export const queue = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx);
    const now = args.now;
    const statuses = ['new', 'pending', 'no_answer', 'postponed'] as const;
    const buckets = await Promise.all(
      statuses.map((s) =>
        ctx.db
          .query('orders')
          .withIndex('by_merchant_confirmation', (ix) => ix.eq('merchantId', merchantId).eq('confirmationStatus', s).lte('nextCallAt', now))
          .take(50),
      ),
    );
    return buckets
      .flat()
      .filter((o) => o.nextCallAt !== undefined)
      .sort((a, b) => (a.nextCallAt ?? 0) - (b.nextCallAt ?? 0))
      .slice(0, 50);
  },
});

export const counts = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx);
    const statuses = ['new', 'pending', 'confirmed', 'cancelled', 'no_answer', 'postponed'] as const;
    const entries = await Promise.all(
      statuses.map(async (s) => {
        const rows = await ctx.db
          .query('orders')
          .withIndex('by_merchant_confirmation', (ix) => ix.eq('merchantId', merchantId).eq('confirmationStatus', s))
          .take(1000);
        return [s, rows.length] as const;
      }),
    );
    return Object.fromEntries(entries) as Record<(typeof statuses)[number], number>;
  },
});

export const get = query({
  args: { orderId: v.id('orders') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx);
    const order = await getOwned(ctx, merchantId, args.orderId);
    const [calls, events, shipment, customer] = await Promise.all([
      ctx.db.query('callAttempts').withIndex('by_order', (q) => q.eq('orderId', order._id)).order('desc').take(50),
      ctx.db.query('orderEvents').withIndex('by_order', (q) => q.eq('orderId', order._id)).order('desc').take(100),
      ctx.db.query('shipments').withIndex('by_order', (q) => q.eq('orderId', order._id)).first(),
      order.customerId ? ctx.db.get(order.customerId) : null,
    ]);
    const names = new Map<string, string>();
    const nameOf = async (id: Doc<'users'>['_id'] | undefined) => {
      if (!id) return null;
      if (!names.has(id)) {
        const u = await ctx.db.get(id);
        names.set(id, [u?.firstName, u?.lastName].filter(Boolean).join(' ') || u?.email || '—');
      }
      return names.get(id) ?? null;
    };
    const duplicate = order.duplicateOf ? await ctx.db.get(order.duplicateOf) : null;
    return {
      order,
      duplicateOf: duplicate && duplicate.merchantId === merchantId ? { _id: duplicate._id, externalName: duplicate.externalName, confirmationStatus: duplicate.confirmationStatus } : null,
      // The client compares lockedUntil with its own clock; queries must not read the wall clock.
      lock: order.lockedBy && order.lockedUntil ? { userId: order.lockedBy, until: order.lockedUntil, name: await nameOf(order.lockedBy) } : null,
      calls: await Promise.all(calls.map(async (c) => ({ ...c, agentName: await nameOf(c.agentId) }))),
      events: await Promise.all(events.map(async (e) => ({ ...e, actorName: await nameOf(e.actorId) }))),
      shipment,
      customer: customer
        ? { ordersCount: customer.ordersCount, deliveredCount: customer.deliveredCount, returnedCount: customer.returnedCount, blocked: customer.blocked }
        : null,
    };
  },
});
