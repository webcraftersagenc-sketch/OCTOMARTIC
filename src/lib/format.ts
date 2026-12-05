import { carrierInfo } from '@shared/carriers/catalog';
import { wilayaName } from '@shared/wilayas';
import i18n, { isLocale } from '@/i18n';

/** Translates a backend error code if we know it, otherwise shows it as-is. */
export function errorLabel(code: string): string {
  const key = `errors.${code}`;
  return i18n.exists(key) ? i18n.t(key as 'errors.unknown') : code;
}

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

/** Display name of a delivery company id from the catalog. */
export function carrierName(id: string): string {
  return carrierInfo(id)?.name ?? id;
}
