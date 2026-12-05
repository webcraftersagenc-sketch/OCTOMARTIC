import { setupConvexAuth } from '@convex-dev/auth/server';
import { setupUsernamePassword } from '@convex-dev/auth/methods/username-password/server';
import { components, internal } from './_generated/api';

/**
 * Accounts are (email, password) pairs. The email is stored as the "username",
 * so no email provider is needed for the MVP. Email verification and password
 * reset come later with the email-password method.
 */
const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

export const { signUpWithUsernamePassword, signInWithUsernamePassword, changePassword } = setupUsernamePassword(auth, {
  component: components.authPassword,
  usernameComponent: components.authUsername,
}).attachUserCallbacks({ createUser: internal.users.createUserPassword });
