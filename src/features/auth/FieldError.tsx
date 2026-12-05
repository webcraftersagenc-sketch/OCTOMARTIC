import { useTranslation } from 'react-i18next';
import type { Messages } from '@/i18n/locales/ar';

type ErrorCode = keyof Messages['auth']['errors'];

function isErrorCode(code: string): code is ErrorCode {
  return ['required', 'email_invalid', 'phone_invalid', 'store_too_short', 'store_too_long', 'store_invalid', 'password_too_short', 'password_mismatch'].includes(code);
}

export function FieldError({ code }: { code?: string }) {
  const { t } = useTranslation();
  if (!code) return null;
  return <p role="alert" className="text-xs text-destructive">{t(`auth.errors.${isErrorCode(code) ? code : 'required'}`)}</p>;
}
