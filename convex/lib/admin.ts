import { planById } from '../../shared/billing';
import { components } from '../_generated/api';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { appError, requireUser } from './access';

export const DAY_MS = 86_400_000;
export const UNLIMITED_ORDERS = 1_000_000_000;

/**
 * The email the user signs in with. It is the username stored by the auth component at
 * sign-up, so unlike `users.email` (filled from the onboarding form) the client cannot choose it.
 */
export async function loginEmail(ctx: QueryCtx | MutationCtx, userId: Id<'users'>): Promise<string | null> {
  const username = await ctx.runQuery(components.authUsername.public.getUsername, { userId });
  return username ? username.trim().toLowerCase() : null;
}

/** Platform admins are listed by email in the PLATFORM_ADMIN_EMAILS env var (comma-separated). */
export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const list = (process.env.PLATFORM_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.trim().toLowerCase());
}

export async function isPlatformAdminUser(ctx: QueryCtx | MutationCtx, userId: Id<'users'>): Promise<boolean> {
  return isAdminEmail(await loginEmail(ctx, userId));
}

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
