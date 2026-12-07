import { planById } from '../../shared/billing';
import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { appError, requireUser } from './access';
import { isPlatformAdminUser } from './adminEmail';

export const DAY_MS = 86_400_000;
export const UNLIMITED_ORDERS = 1_000_000_000;

export { isAdminEmail, isPlatformAdminUser, loginEmail } from './adminEmail';

export async function requirePlatformAdmin(ctx: QueryCtx | MutationCtx): Promise<Doc<'users'>> {
  const user = await requireUser(ctx);
  if (!(await isPlatformAdminUser(ctx, user._id))) throw appError('FORBIDDEN', 'Platform admins only');
  return user;
}

/** Stores created before approvals existed have no status and count as active. */
export function storeStatus(merchant: Doc<'merchants'>): 'pending' | 'active' | 'suspended' {
  return merchant.status ?? 'active';
}

/**
 * Activates (or extends) a paid plan: the period starts when the current paid period ends,
 * and the plan's order quota is added for each month.
 */
export async function applyPlan(ctx: MutationCtx, merchant: Doc<'merchants'>, planId: string, months: number): Promise<void> {
  const plan = planById(planId);
  if (!plan) throw appError('INVALID_INPUT', 'plan_invalid');
  const now = Date.now();
  const start = merchant.plan === 'paid' && merchant.planEndsAt && merchant.planEndsAt > now ? merchant.planEndsAt : now;
  const addedOrders = plan.orders === null ? UNLIMITED_ORDERS : plan.orders * months;
  await ctx.db.patch(merchant._id, {
    plan: 'paid',
    planId: plan.id,
    planEndsAt: start + months * 30 * DAY_MS,
    orderQuota: Math.min(merchant.orderQuota + addedOrders, UNLIMITED_ORDERS),
  });
}
