import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LOCALES, type Locale } from '@shared/statuses';
import { ar, type Messages } from './locales/ar';
import { en } from './locales/en';
import { fr } from './locales/fr';

const STORAGE_KEY = 'locale';
export const DEFAULT_LOCALE: Locale = 'ar';

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Messages };
  }
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function directionOf(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

function applyDocumentLocale(locale: Locale): void {
  document.documentElement.lang = locale;
  document.documentElement.dir = directionOf(locale);
}

const stored = localStorage.getItem(STORAGE_KEY);
const initial: Locale = isLocale(stored) ? stored : DEFAULT_LOCALE;

void i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, fr: { translation: fr }, en: { translation: en } },
  lng: initial,
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false },
});
applyDocumentLocale(initial);

export async function setLocale(locale: Locale): Promise<void> {
  localStorage.setItem(STORAGE_KEY, locale);
  applyDocumentLocale(locale);
  await i18n.changeLanguage(locale);
}

export default i18n;
