import { appError } from './access';

export function requireEnv(name: 'ENCRYPTION_KEY' | 'SHOPIFY_API_KEY' | 'SHOPIFY_API_SECRET' | 'SITE_URL' | 'CONVEX_SITE_URL'): string {
  const value = process.env[name];
  if (!value) throw appError('INVALID_INPUT', `Missing environment variable ${name}`);
  return value;
}
