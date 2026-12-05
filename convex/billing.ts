import { v } from 'convex/values';
import { isBillingMonths, isMethodConfigured, planById, quoteDzd, quoteUsdt } from '../shared/billing';
import type { Doc } from './_generated/dataModel';
import { mutation, query, type MutationCtx, type QueryCtx } from './_generated/server';
import { appError, requireMember, requireUser } from './lib/access';

const methodV = v.union(v.literal('baridimob'), v.literal('ccp'), v.literal('binance'));
const statusV = v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected'));
const DAY_MS = 86_400_000;
const MAX_PENDING = 3;
const UNLIMITED_ORDERS = 1_000_000_000;

/** Platform admins are listed by email in the PLATFORM_ADMIN_EMAILS env var (comma-separated). */
function isAdminEmail(email: string | undefined): boolean {
  if (!email) return false;
  const list = (process.env.PLATFORM_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

async function requirePlatformAdmin(ctx: QueryCtx | MutationCtx): Promise<Doc<'users'>> {
  const user = await requireUser(ctx);
  if (!isAdminEmail(user.email)) throw appError('FORBIDDEN', 'Platform admins only');
  return user;
}

export const isPlatformAdmin = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireUser(ctx);
    return isAdminEmail(user.email);
  },
});

/** Upload URL for a payment receipt image. */
export const generateReceiptUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireMember(ctx, 'manager');
    return await ctx.storage.generateUploadUrl();
  },
});

export const submitPayment = mutation({
  args: {
    planId: v.string(),
    months: v.number(),
    method: methodV,
    reference: v.string(),
    receiptId: v.optional(v.id('_storage')),
  },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'manager');
    const plan = planById(args.planId);
    if (!plan || !isBillingMonths(args.months)) throw appError('INVALID_INPUT', 'plan_invalid');
    const amountDzd = quoteDzd(plan, args.months);
    if (amountDzd === null) throw appError('INVALID_INPUT', 'plan_contact_us');
    if (!isMethodConfigured(args.method)) throw appError('INVALID_INPUT', 'method_unavailable');
    const reference = args.reference.trim();
    if (!/^[A-Za-z0-9 _./#-]{4,64}$/.test(reference)) throw appError('INVALID_INPUT', 'reference_invalid');

    const pending = await ctx.db
      .query('payments')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .order('desc')
      .take(20);
    if (pending.filter((p) => p.status === 'pending').length >= MAX_PENDING) throw appError('CONFLICT', 'too_many_pending');

    await ctx.db.insert('payments', {
      merchantId,
      submittedBy: userId,
      planId: plan.id,
      months: args.months,
      method: args.method,
      amountDzd,
      amountUsdt: args.method === 'binance' ? (quoteUsdt(amountDzd) ?? undefined) : undefined,
      reference,
      receiptId: args.receiptId,
      status: 'pending',
    });
    return null;
  },
});

export const myPayments = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId, merchant } = await requireMember(ctx, 'manager');
    const rows = await ctx.db
      .query('payments')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .order('desc')
      .take(20);
    return {
      plan: merchant.plan,
      planId: merchant.planId ?? null,
      planEndsAt: merchant.planEndsAt ?? null,
      trialEndsAt: merchant.trialEndsAt,
      payments: rows.map((p) => ({
        _id: p._id,
        _creationTime: p._creationTime,
        planId: p.planId,
        months: p.months,
        method: p.method,
        amountDzd: p.amountDzd,
        amountUsdt: p.amountUsdt ?? null,
        reference: p.reference,
        status: p.status,
        note: p.note ?? null,
      })),
    };
  },
});

export const adminListPayments = query({
  args: { status: statusV },
  handler: async (ctx, args) => {
    await requirePlatformAdmin(ctx);
    const rows = await ctx.db
      .query('payments')
      .withIndex('by_status', (q) => q.eq('status', args.status))
      .order('desc')
      .take(100);
    return Promise.all(
      rows.map(async (p) => {
        const merchant = await ctx.db.get(p.merchantId);
        const submitter = await ctx.db.get(p.submittedBy);
        return {
          _id: p._id,
          _creationTime: p._creationTime,
          merchantName: merchant?.name ?? '',
          merchantSlug: merchant?.slug ?? '',
          submitterEmail: submitter?.email ?? '',
          planId: p.planId,
          months: p.months,
          method: p.method,
          amountDzd: p.amountDzd,
          amountUsdt: p.amountUsdt ?? null,
          reference: p.reference,
          receiptUrl: p.receiptId ? await ctx.storage.getUrl(p.receiptId) : null,
          status: p.status,
          note: p.note ?? null,
        };
      }),
    );
  },
});

/** Approving extends the merchant's paid period and adds the plan's order quota for each month. */
export const reviewPayment = mutation({
  args: { paymentId: v.id('payments'), approve: v.boolean(), note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const admin = await requirePlatformAdmin(ctx);
    const payment = await ctx.db.get(args.paymentId);
    if (!payment) throw appError('NOT_FOUND');
    if (payment.status !== 'pending') throw appError('CONFLICT', 'already_reviewed');
    const now = Date.now();
    const note = args.note?.trim().slice(0, 300) || undefined;
    await ctx.db.patch(payment._id, { status: args.approve ? 'approved' : 'rejected', reviewedBy: admin._id, reviewedAt: now, note });
    if (!args.approve) return null;

    const merchant = await ctx.db.get(payment.merchantId);
    const plan = planById(payment.planId);
    if (!merchant || !plan) throw appError('NOT_FOUND');
    const start = merchant.plan === 'paid' && merchant.planEndsAt && merchant.planEndsAt > now ? merchant.planEndsAt : now;
    const addedOrders = plan.orders === null ? UNLIMITED_ORDERS : plan.orders * payment.months;
    await ctx.db.patch(merchant._id, {
      plan: 'paid',
      planId: plan.id,
      planEndsAt: start + payment.months * 30 * DAY_MS,
      orderQuota: Math.min(merchant.orderQuota + addedOrders, UNLIMITED_ORDERS),
    });
    return null;
  },
});
