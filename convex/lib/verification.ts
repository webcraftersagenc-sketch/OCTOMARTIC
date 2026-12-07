import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { isPlatformAdminUser } from './adminEmail';
import { emailConfigured } from './email';

/**
 * Whether this user must still confirm their email before using the app.
 * Off until email sending is configured (otherwise nobody could sign up), and never for
 * platform admins or users verified already (including accounts that existed before).
 */
export async function needsEmailVerification(ctx: QueryCtx | MutationCtx, user: Doc<'users'>): Promise<boolean> {
  if (user.emailVerifiedAt) return false;
  if (!emailConfigured()) return false;
  return !(await isPlatformAdminUser(ctx, user._id));
}
