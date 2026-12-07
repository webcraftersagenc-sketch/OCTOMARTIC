import { components } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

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
