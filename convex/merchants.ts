import { v } from 'convex/values';
import { WILAYA_COUNT } from '../shared/wilayas';
import { normalizeAlgerianPhone } from '../shared/phone';
import { DEFAULT_MAX_CALL_ATTEMPTS, DEFAULT_RETRY_DELAYS_MINUTES } from '../shared/scheduling';
import { storeSlugSchema } from '../shared/schemas/auth';
import { mutation, type MutationCtx } from './_generated/server';
import { appError, requireMember, requireUser } from './lib/access';
import { isAdminEmail, loginEmail } from './lib/admin';

const TRIAL_DAYS = 10;
const TRIAL_ORDER_QUOTA = 5000;

async function slugTaken(ctx: MutationCtx, slug: string): Promise<boolean> {
  const row = await ctx.db
    .query('merchants')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .first();
  return row !== null;
}

/** A free store id from the email's name part: "belkacem.blt@gmail.com" → "belkacem-blt", then "-2", "-3"... */
async function uniqueSlugFor(ctx: MutationCtx, email: string): Promise<string> {
  let base = (email.split('@')[0] ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/, '');
  if (base.length < 3) base = `store-${base}`.replace(/-+$/, '');
  if (!(await slugTaken(ctx, base))) return base;
  for (let n = 2; n < 50; n++) {
    const candidate = `${base}-${n}`;
    if (!(await slugTaken(ctx, candidate))) return candidate;
  }
  // Very common names: fall back to a random suffix.
  for (;;) {
    const candidate = `${base}-${Math.random().toString(36).slice(2, 7)}`;
    if (!(await slugTaken(ctx, candidate))) return candidate;
  }
}

/**
 * Onboarding: called right after sign-up. Creates the merchant (store) and makes
 * the caller its owner.
 */
export const createMerchant = mutation({
  args: {
    /** Optional: without it, a unique store id is made from the email. */
    store: v.optional(v.string()),
    email: v.string(),
    firstName: v.string(),
    lastName: v.string(),
    phone: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const phone = normalizeAlgerianPhone(args.phone);
    if (!phone.ok) throw appError('INVALID_INPUT', 'phone_invalid');

    // The verified sign-in email, not the one sent by the form: platform admin rights depend on it.
    const email = (await loginEmail(ctx, user._id)) ?? args.email.trim().toLowerCase();

    let slug: string;
    if (args.store?.trim()) {
      const parsed = storeSlugSchema.safeParse(args.store);
      if (!parsed.success) throw appError('INVALID_INPUT', 'store_invalid');
      if (await slugTaken(ctx, parsed.data)) throw appError('CONFLICT', 'store_taken');
      slug = parsed.data;
    } else {
      slug = await uniqueSlugFor(ctx, email);
    }

    const merchantId = await ctx.db.insert('merchants', {
      name: [args.firstName.trim(), args.lastName.trim()].filter(Boolean).join(' ').slice(0, 80) || slug,
      slug,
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
