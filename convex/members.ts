import { v } from 'convex/values';
import { randomToken, sha256Hex } from '../shared/crypto';
import { internal } from './_generated/api';
import { action, internalMutation, mutation, query } from './_generated/server';
import { appError, hasRole, requireMember, requireUser } from './lib/access';
import { roleV } from './validators';

const INVITE_TTL_MS = 7 * 86_400_000;

export const list = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx, 'agent');
    const memberships = await ctx.db
      .query('memberships')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .take(500);
    return Promise.all(
      memberships.map(async (m) => {
        const u = await ctx.db.get(m.userId);
        return {
          membershipId: m._id,
          userId: m.userId,
          role: m.role,
          since: m._creationTime,
          name: [u?.firstName, u?.lastName].filter(Boolean).join(' '),
          email: u?.email ?? '',
          phone: u?.phone ?? '',
        };
      }),
    );
  },
});

export const listInvitations = query({
  args: {},
  handler: async (ctx) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const all = await ctx.db
      .query('invitations')
      .withIndex('by_merchant', (q) => q.eq('merchantId', merchantId))
      .order('desc')
      .take(100);
    // Expiry is filtered on the client (queries must not read the wall clock); acceptInvitation enforces it.
    return all
      .filter((i) => i.status === 'pending')
      .map((i) => ({ _id: i._id, email: i.email, role: i.role, expiresAt: i.expiresAt }));
  },
});

/** Returns a one-time token (generated in an action for secure randomness); only its hash is stored. */
export const invite = action({
  args: { email: v.string(), role: roleV },
  handler: async (ctx, args): Promise<{ token: string }> => {
    const token = randomToken();
    await ctx.runMutation(internal.members.createInvitation, { email: args.email, role: args.role, tokenHash: await sha256Hex(token) });
    return { token };
  },
});

export const createInvitation = internalMutation({
  args: { email: v.string(), role: roleV, tokenHash: v.string() },
  handler: async (ctx, args) => {
    // Identity is propagated from the calling action.
    const { merchantId, role } = await requireMember(ctx, 'manager');
    if (args.role === 'owner' && role !== 'owner') throw appError('FORBIDDEN', 'Only owners can invite owners');
    const email = args.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw appError('INVALID_INPUT', 'email_invalid');
    await ctx.db.insert('invitations', { merchantId, email, role: args.role, tokenHash: args.tokenHash, expiresAt: Date.now() + INVITE_TTL_MS, status: 'pending' });
    return null;
  },
});

export const acceptInvitation = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    const hash = await sha256Hex(args.token);
    const inv = await ctx.db
      .query('invitations')
      .withIndex('by_token', (q) => q.eq('tokenHash', hash))
      .unique();
    if (!inv || inv.status !== 'pending' || inv.expiresAt < Date.now()) throw appError('NOT_FOUND', 'invitation_invalid');
    const existing = await ctx.db
      .query('memberships')
      .withIndex('by_merchant_user', (q) => q.eq('merchantId', inv.merchantId).eq('userId', user._id))
      .unique();
    // Opening the link while signed in as someone already in the store (often the owner testing it)
    // must not use up the invitation.
    if (existing) throw appError('CONFLICT', 'invitation_already_member');
    // The link only works for the invited address, so a forwarded link cannot be used by someone else.
    const email = user.email?.trim().toLowerCase();
    if (email && email !== inv.email) throw appError('FORBIDDEN', 'invitation_wrong_email');
    await ctx.db.insert('memberships', { merchantId: inv.merchantId, userId: user._id, role: inv.role });
    await ctx.db.patch(inv._id, { status: 'accepted' });
    await ctx.db.patch(user._id, { activeMerchantId: inv.merchantId, email: user.email ?? inv.email });
    return null;
  },
});

export const revokeInvitation = mutation({
  args: { invitationId: v.id('invitations') },
  handler: async (ctx, args) => {
    const { merchantId } = await requireMember(ctx, 'manager');
    const inv = await ctx.db.get(args.invitationId);
    if (!inv || inv.merchantId !== merchantId) throw appError('NOT_FOUND');
    await ctx.db.patch(inv._id, { status: 'revoked' });
    return null;
  },
});

export const changeRole = mutation({
  args: { membershipId: v.id('memberships'), role: roleV },
  handler: async (ctx, args) => {
    const { merchantId, userId } = await requireMember(ctx, 'owner');
    const m = await ctx.db.get(args.membershipId);
    if (!m || m.merchantId !== merchantId) throw appError('NOT_FOUND');
    if (m.userId === userId) throw appError('FORBIDDEN', 'Cannot change your own role');
    await ctx.db.patch(m._id, { role: args.role });
    return null;
  },
});

export const remove = mutation({
  args: { membershipId: v.id('memberships') },
  handler: async (ctx, args) => {
    const { merchantId, userId, role } = await requireMember(ctx, 'manager');
    const m = await ctx.db.get(args.membershipId);
    if (!m || m.merchantId !== merchantId) throw appError('NOT_FOUND');
    if (m.userId === userId) throw appError('FORBIDDEN', 'Cannot remove yourself');
    if (!hasRole(role, m.role)) throw appError('FORBIDDEN', 'Cannot remove a higher role');
    await ctx.db.delete(m._id);
    return null;
  },
});
