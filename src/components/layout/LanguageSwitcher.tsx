import { useTranslation } from 'react-i18next';
import { LOCALES, type Locale } from '@shared/statuses';
import { isLocale, setLocale } from '@/i18n';

const LABELS: Record<Locale, string> = { ar: 'العربية', fr: 'Français', en: 'English' };

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <select
      aria-label={t('common.language')}
      className="rounded-md border bg-background px-2 py-1 text-sm"
      value={i18n.language}
      onChange={(e) => {
        if (isLocale(e.target.value)) void setLocale(e.target.value);
      }}
    >
      {LOCALES.map((l) => (
        <option key={l} value={l}>
          {LABELS[l]}
        </option>
      ))}
    </select>
  );
}
