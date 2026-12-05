import { ConvexError } from 'convex/values';
import i18n from '@/i18n';

/**
 * Picks the most specific translatable key for a backend error:
 * our ConvexError message (e.g. "store_taken"), then its code (e.g. "FORBIDDEN"), else "unknown".
 */
export function errorCode(e: unknown): string {
  const candidates: string[] = [];
  if (e instanceof ConvexError) {
    const data: unknown = e.data;
    if (typeof data === 'string') candidates.push(data);
    if (typeof data === 'object' && data !== null) {
      if ('message' in data && typeof data.message === 'string') candidates.push(data.message);
      if ('code' in data && typeof data.code === 'string') candidates.push(data.code);
    }
  }
  return candidates.find((c) => i18n.exists(`errors.${c}`)) ?? 'unknown';
}
