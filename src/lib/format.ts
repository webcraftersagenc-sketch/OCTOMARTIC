import { wilayaName } from '@shared/wilayas';
import { isLocale } from '@/i18n';

export function formatDzd(n: number, lang: string): string {
  return `${n.toLocaleString(lang)} ${lang === 'ar' ? 'دج' : 'DA'}`;
}

export function formatDateTime(ts: number, lang: string): string {
  return new Date(ts).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' });
}

export function wilayaLabel(code: number | undefined, lang: string): string {
  if (!code) return '—';
  return `${String(code).padStart(2, '0')} ${wilayaName(code, isLocale(lang) ? lang : 'ar')}`;
}

/** datetime-local input value for a timestamp (local time). */
export function toLocalInput(ts: number): string {
  const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60_000);
  return d.toISOString().slice(0, 16);
}
