import { v } from 'convex/values';
import { internalMutation, mutation, query } from './_generated/server';
import { getAuthUserId } from '@convex-dev/auth/server';
import { normalizeAlgerianPhone } from '../shared/phone';
import { appError, requireUser } from './lib/access';
import { localeV } from './validators';
import { needsEmailVerification } from './lib/verification';

/** Called by Convex Auth when a new account signs up. Profile data is filled during onboarding. */
export const createUserPassword = internalMutation({
  args: { method: v.object({ name: v.string(), profile: v.object({}) }) },
  returns: v.id('users'),
  handler: async (ctx) => ctx.db.insert('users', {}),
});

/** The signed-in user with their active merchant and role, or null when signed out. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const user = await ctx.db.get(userId);
    if (!user) return null;
    const merchantId = user.activeMerchantId;
    const merchant = merchantId ? await ctx.db.get(merchantId) : null;
    const membership = merchantId
      ? await ctx.db
          .query('memberships')
          .withIndex('by_merchant_user', (q) => q.eq('merchantId', merchantId).eq('userId', userId))
          .unique()
      : null;
    return {
      user: {
        _id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        locale: user.locale,
        needsEmailVerification: await needsEmailVerification(ctx, user),
      },
      merchant:
        merchant && membership
          ? {
              _id: merchant._id,
              name: merchant.name,
              slug: merchant.slug,
              plan: merchant.plan,
              status: merchant.status ?? 'active',
              trialEndsAt: merchant.trialEndsAt,
              orderQuota: merchant.orderQuota,
              ordersUsed: merchant.ordersUsed,
              settings: merchant.settings,
            }
          : null,
      role: membership?.role ?? null,
    };
  },
});

export const updateProfile = mutation({
  args: {
    firstName: v.string(),
    lastName: v.string(),
    phone: v.optional(v.string()),
    locale: v.optional(localeV),
  },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const phone = args.phone === undefined ? null : normalizeAlgerianPhone(args.phone);
    if (phone && !phone.ok) throw appError('INVALID_INPUT', 'phone_invalid');
    await ctx.db.patch(user._id, {
      firstName: args.firstName.trim().slice(0, 50),
      lastName: args.lastName.trim().slice(0, 50),
      ...(phone?.ok ? { phone: phone.e164 } : {}),
      ...(args.locale ? { locale: args.locale } : {}),
    });
    return null;
  },
});
