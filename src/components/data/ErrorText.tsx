import { useTranslation } from 'react-i18next';

/** Shows a translated error for a backend code, falling back to a generic message. */
export function ErrorText({ code }: { code: string | null | undefined }) {
  const { t, i18n } = useTranslation();
  if (!code) return null;
  const key = `errors.${code}`;
  return (
    <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {i18n.exists(key) ? t(key as 'errors.unknown') : t('errors.unknown')}
    </p>
  );
}
