import { getAuthUserId } from '@convex-dev/auth/server';
import { ConvexError } from 'convex/values';
import type { Role } from '../../shared/statuses';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { needsEmailVerification } from './verification';

const RANK: Record<Role, number> = { agent: 1, manager: 2, owner: 3 };

export type AppErrorCode =
  | 'UNAUTHENTICATED'
  | 'NO_MERCHANT'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'INVALID_INPUT'
  | 'LOCKED';

export function appError(code: AppErrorCode, message?: string): ConvexError<{ code: AppErrorCode; message: string }> {
  return new ConvexError({ code, message: message ?? code });
}

export async function requireUser(ctx: QueryCtx | MutationCtx): Promise<Doc<'users'>> {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw appError('UNAUTHENTICATED');
  const user = await ctx.db.get(userId);
  if (!user) throw appError('UNAUTHENTICATED');
  return user;
}

export interface MemberContext {
  user: Doc<'users'>;
  userId: Id<'users'>;
  merchant: Doc<'merchants'>;
  merchantId: Id<'merchants'>;
  role: Role;
}

/**
 * Resolves the caller's merchant from their identity (never from client input)
 * and checks they hold at least `minRole`.
 */
export async function requireMember(ctx: QueryCtx | MutationCtx, minRole: Role = 'agent'): Promise<MemberContext> {
  const user = await requireUser(ctx);
  const merchantId = user.activeMerchantId;
  if (!merchantId) throw appError('NO_MERCHANT');
  const membership = await ctx.db
    .query('memberships')
    .withIndex('by_merchant_user', (q) => q.eq('merchantId', merchantId).eq('userId', user._id))
    .unique();
  if (!membership) throw appError('FORBIDDEN', 'Not a member of this merchant');
  if (RANK[membership.role] < RANK[minRole]) throw appError('FORBIDDEN', `Requires ${minRole}`);
  const merchant = await ctx.db.get(merchantId);
  if (!merchant) throw appError('NO_MERCHANT');
  // The user must have confirmed their email with the emailed code.
  if (await needsEmailVerification(ctx, user)) throw appError('FORBIDDEN', 'email_unverified');
  // New stores wait for a platform admin to approve them; suspended stores are locked out.
  if (merchant.status === 'pending') throw appError('FORBIDDEN', 'account_pending');
  if (merchant.status === 'suspended') throw appError('FORBIDDEN', 'account_suspended');
  return { user, userId: user._id, merchant, merchantId, role: membership.role };
}

/** Loads a document and checks it belongs to the caller's merchant. */
export async function getOwned<T extends 'orders' | 'shipments' | 'callAttempts' | 'shopifyStores' | 'carrierAccounts' | 'alerts' | 'products'>(
  ctx: QueryCtx | MutationCtx,
  merchantId: Id<'merchants'>,
  id: Id<T>,
): Promise<Doc<T>> {
  const doc = await ctx.db.get(id);
  const owner: unknown = doc && 'merchantId' in doc ? doc.merchantId : null;
  if (!doc || owner !== merchantId) throw appError('NOT_FOUND');
  return doc;
}

export function hasRole(role: Role, minRole: Role): boolean {
  return RANK[role] >= RANK[minRole];
}
