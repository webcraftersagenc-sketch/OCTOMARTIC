import { v } from 'convex/values';
import { planById } from '../shared/billing';
import { components } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server';
import { appError } from './lib/access';
import { applyPlan, DAY_MS, loginEmail, requirePlatformAdmin, storeStatus, UNLIMITED_ORDERS } from './lib/admin';

const LIST_LIMIT = 200;
const COUNT_LIMIT = 500;
const filterV = v.union(v.literal('pending'), v.literal('active'), v.literal('suspended'), v.literal('all'));
const statusV = v.union(v.literal('active'), v.literal('suspended'));

async function storesFor(ctx: QueryCtx, filter: 'pending' | 'active' | 'suspended' | 'all'): Promise<Doc<'merchants'>[]> {
  if (filter === 'all') return ctx.db.query('merchants').order('desc').take(LIST_LIMIT);
  const rows = await ctx.db
    .query('merchants')
    .withIndex('by_status', (q) => q.eq('status', filter))
    .order('desc')
    .take(LIST_LIMIT);
  if (filter !== 'active') return rows;
  // Stores created before approvals existed have no status and count as active.
  const legacy = await ctx.db
    .query('merchants')
    .withIndex('by_status', (q) => q.eq('status', undefined))
    .order('desc')
    .take(LIST_LIMIT);
  return [...rows, ...legacy].sort((a, b) => b._creationTime - a._creationTime).slice(0, LIST_LIMIT);
}

/** Numbers for the admin header; counts stop at COUNT_LIMIT. */
export const overview = query({
  args: {},
  handler: async (ctx) => {
    await requirePlatformAdmin(ctx);
    const pendingStores = await ctx.db
      .query('merchants')
      .withIndex('by_status', (q) => q.eq('status', 'pending'))
      .take(COUNT_LIMIT);
    const pendingPayments = await ctx.db
      .query('payments')
      .withIndex('by_status', (q) => q.eq('status', 'pending'))
      .take(COUNT_LIMIT);
    const allStores = await ctx.db.query('merchants').take(COUNT_LIMIT);
    return {
      pendingStores: pendingStores.length,
      pendingPayments: pendingPayments.length,
      stores: allStores.length,
      paidStores: allStores.filter((m) => m.plan === 'paid').length,
      countLimit: COUNT_LIMIT,
    };
  },
});

export const listStores = query({
  args: { filter: filterV, search: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    const stores = await storesFor(ctx, args.filter);
    const rows = await Promise.all(
      stores.map(async (m) => {
        const owner = await ctx.db.get(m.createdBy);
        return {
          _id: m._id,
          _creationTime: m._creationTime,
          name: m.name,
          slug: m.slug,
          status: storeStatus(m),
          plan: m.plan,
          planId: m.planId ?? null,
          planEndsAt: m.planEndsAt ?? null,
          trialEndsAt: m.trialEndsAt,
          orderQuota: m.orderQuota,
          ordersUsed: m.ordersUsed,
          ownerEmail: (await loginEmail(ctx, m.createdBy)) ?? owner?.email ?? '',
          ownerName: [owner?.firstName, owner?.lastName].filter(Boolean).join(' '),
          ownerPhone: owner?.phone ?? '',
        };
      }),
    );
    const needle = args.search?.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((r) => [r.name, r.slug, r.ownerEmail, r.ownerName, r.ownerPhone].some((f) => f.toLowerCase().includes(needle)));
  },
});

async function getStore(ctx: QueryCtx, merchantId: Doc<'merchants'>['_id']): Promise<Doc<'merchants'>> {
  const merchant = await ctx.db.get(merchantId);
  if (!merchant) throw appError('NOT_FOUND');
  return merchant;
}

/** Approve a new store, suspend one, or reactivate it. */
export const setStoreStatus = mutation({
  args: { merchantId: v.id('merchants'), status: statusV },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    const merchant = await getStore(ctx, args.merchantId);
    await ctx.db.patch(merchant._id, { status: args.status });
    return null;
  },
});

/**
 * Set a store's status from the command line, e.g. to unlock an admin's own store created before
 * their email was in PLATFORM_ADMIN_EMAILS:
 *   npx convex run admin:setStoreStatusBySlug '{"slug":"mystore","status":"active"}'
 */
export const setStoreStatusBySlug = internalMutation({
  args: { slug: v.string(), status: v.union(v.literal('pending'), v.literal('active'), v.literal('suspended')) },
  handler: async (ctx, args) => {
    const merchant = await ctx.db
      .query('merchants')
      .withIndex('by_slug', (q) => q.eq('slug', args.slug.trim().toLowerCase()))
      .unique();
    if (!merchant) throw appError('NOT_FOUND');
    await ctx.db.patch(merchant._id, { status: args.status });
    return null;
  },
});

/**
 * Set a new password for an account from the command line (there is no email reset yet).
 * Internal: only someone with access to the Convex project can run it.
 *   npx convex run admin:resetPassword '{"email":"someone@example.com","password":"new-password"}'
 */
export const resetPassword = internalMutation({
  args: { email: v.string(), password: v.string() },
  handler: async (ctx, args) => {
    const userId = await ctx.runQuery(components.authUsername.public.getUserIdByUsername, { username: args.email.trim().toLowerCase() });
    if (!userId) throw appError('NOT_FOUND');
    const result = await ctx.runMutation(components.authPassword.public._internal_dangerous_setPassword, {
      userId,
      password: args.password,
      minimumLength: 8,
    });
    if (!result.success) throw appError('INVALID_INPUT', result.userError.error);
    return null;
  },
});

/** Activate or extend a paid plan without a payment request (e.g. paid in cash). */
export const activatePlan = mutation({
  args: { merchantId: v.id('merchants'), planId: v.string(), months: v.number() },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    if (!planById(args.planId) || !Number.isInteger(args.months) || args.months < 1 || args.months > 36) {
      throw appError('INVALID_INPUT', 'plan_invalid');
    }
    const merchant = await getStore(ctx, args.merchantId);
    await applyPlan(ctx, merchant, args.planId, args.months);
    // Activating a plan also approves the account.
    if (storeStatus(merchant) === 'pending') await ctx.db.patch(merchant._id, { status: 'active' });
    return null;
  },
});

/** End the paid plan now; the store goes back to the trial plan, ending today. */
export const cancelPlan = mutation({
  args: { merchantId: v.id('merchants') },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    const merchant = await getStore(ctx, args.merchantId);
    const now = Date.now();
    await ctx.db.patch(merchant._id, {
      plan: 'trial',
      planId: undefined,
      planEndsAt: undefined,
      trialEndsAt: Math.min(merchant.trialEndsAt, now),
    });
    return null;
  },
});

/** Add days to the free trial (counted from today if it already ended). */
export const extendTrial = mutation({
  args: { merchantId: v.id('merchants'), days: v.number() },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    if (!Number.isInteger(args.days) || args.days < 1 || args.days > 365) throw appError('INVALID_INPUT', 'days_invalid');
    const merchant = await getStore(ctx, args.merchantId);
    const start = Math.max(merchant.trialEndsAt, Date.now());
    await ctx.db.patch(merchant._id, { trialEndsAt: start + args.days * DAY_MS });
    return null;
  },
});

/** Add (or with a negative number, remove) orders from the store's quota. */
export const adjustQuota = mutation({
  args: { merchantId: v.id('merchants'), orders: v.number() },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    if (!Number.isInteger(args.orders) || args.orders === 0 || Math.abs(args.orders) > 1_000_000) {
      throw appError('INVALID_INPUT', 'orders_invalid');
    }
    const merchant = await getStore(ctx, args.merchantId);
    const quota = Math.min(Math.max(merchant.orderQuota + args.orders, merchant.ordersUsed), UNLIMITED_ORDERS);
    await ctx.db.patch(merchant._id, { orderQuota: quota });
    return null;
  },
});
