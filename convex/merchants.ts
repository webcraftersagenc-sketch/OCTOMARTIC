import { v } from 'convex/values';
import { WILAYA_COUNT } from '../shared/wilayas';
import { normalizeAlgerianPhone } from '../shared/phone';
import { DEFAULT_MAX_CALL_ATTEMPTS, DEFAULT_RETRY_DELAYS_MINUTES } from '../shared/scheduling';
import { storeSlugSchema } from '../shared/schemas/auth';
import { mutation } from './_generated/server';
import { appError, requireMember, requireUser } from './lib/access';
import { isAdminEmail, loginEmail } from './lib/admin';

const TRIAL_DAYS = 10;
const TRIAL_ORDER_QUOTA = 5000;

/**
 * Onboarding: called right after sign-up. Creates the merchant (store) and makes
 * the caller its owner.
 */
export const createMerchant = mutation({
  args: {
    store: v.string(),
    email: v.string(),
    firstName: v.string(),
    lastName: v.string(),
    phone: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const slug = storeSlugSchema.safeParse(args.store);
    if (!slug.success) throw appError('INVALID_INPUT', 'store_invalid');
    const phone = normalizeAlgerianPhone(args.phone);
    if (!phone.ok) throw appError('INVALID_INPUT', 'phone_invalid');

    const taken = await ctx.db
      .query('merchants')
      .withIndex('by_slug', (q) => q.eq('slug', slug.data))
      .unique();
    if (taken) throw appError('CONFLICT', 'store_taken');

    // The verified sign-in email, not the one sent by the form: platform admin rights depend on it.
    const email = (await loginEmail(ctx, user._id)) ?? args.email.trim().toLowerCase();
    const merchantId = await ctx.db.insert('merchants', {
      name: slug.data,
      slug: slug.data,
      locale: 'ar',
      plan: 'trial',
      status: isAdminEmail(email) ? 'active' : 'pending',
      trialEndsAt: Date.now() + TRIAL_DAYS * 86_400_000,
      orderQuota: TRIAL_ORDER_QUOTA,
      ordersUsed: 0,
      settings: { maxCallAttempts: DEFAULT_MAX_CALL_ATTEMPTS, retryDelayMinutes: [...DEFAULT_RETRY_DELAYS_MINUTES] },
      createdBy: user._id,
    });
    await ctx.db.insert('memberships', { merchantId, userId: user._id, role: 'owner' });
    await ctx.db.patch(user._id, {
      email,
      firstName: args.firstName.trim().slice(0, 50),
      lastName: args.lastName.trim().slice(0, 50),
      phone: phone.e164,
      activeMerchantId: merchantId,
    });
    return merchantId;
  },
});

/** After sign-in: switch to the store the user typed, if they are a member of it. */
export const selectStore = mutation({
  args: { store: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const slug = args.store.trim().toLowerCase();
    const merchant = await ctx.db
      .query('merchants')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique();
    const membership = merchant
      ? await ctx.db
          .query('memberships')
          .withIndex('by_merchant_user', (q) => q.eq('merchantId', merchant._id).eq('userId', user._id))
          .unique()
      : null;
    // Same error for "no such store" and "not a member" to avoid leaking store names.
    if (!merchant || !membership) throw appError('FORBIDDEN', 'store_access_denied');
    await ctx.db.patch(user._id, { activeMerchantId: merchant._id });
    return null;
  },
});

export const updateSettings = mutation({
  args: {
    name: v.optional(v.string()),
    maxCallAttempts: v.optional(v.number()),
    retryDelayMinutes: v.optional(v.array(v.number())),
    originWilayaCode: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { merchant } = await requireMember(ctx, 'manager');
    const max = args.maxCallAttempts ?? merchant.settings.maxCallAttempts;
    const delays = args.retryDelayMinutes ?? merchant.settings.retryDelayMinutes;
    if (!Number.isInteger(max) || max < 1 || max > 20) throw appError('INVALID_INPUT', 'maxCallAttempts must be 1–20');
    if (args.originWilayaCode !== undefined && (!Number.isInteger(args.originWilayaCode) || args.originWilayaCode < 1 || args.originWilayaCode > WILAYA_COUNT)) {
      throw appError('INVALID_INPUT', 'wilaya_invalid');
    }
    if (delays.length === 0 || delays.some((d) => !Number.isFinite(d) || d < 1 || d > 7 * 24 * 60)) {
      throw appError('INVALID_INPUT', 'retry delays must be 1 minute – 7 days');
    }
    await ctx.db.patch(merchant._id, {
      ...(args.name ? { name: args.name.trim().slice(0, 80) } : {}),
      settings: { ...merchant.settings, maxCallAttempts: max, retryDelayMinutes: delays, ...(args.originWilayaCode !== undefined ? { originWilayaCode: args.originWilayaCode } : {}) },
    });
    return null;
  },
});

/** After sign-in: make sure the user lands in one of their stores (the last used one if still valid). */
export const ensureActiveStore = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    const active = user.activeMerchantId;
    if (active) {
      const current = await ctx.db
        .query('memberships')
        .withIndex('by_merchant_user', (q) => q.eq('merchantId', active).eq('userId', user._id))
        .unique();
      if (current) return null;
    }
    const first = await ctx.db
      .query('memberships')
      .withIndex('by_user', (q) => q.eq('userId', user._id))
      .first();
    await ctx.db.patch(user._id, { activeMerchantId: first?.merchantId });
    return null;
  },
});
