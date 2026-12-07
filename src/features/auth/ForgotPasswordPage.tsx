import { useState } from 'react';
import { useAction } from 'convex/react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { EnvelopeSimple, PaperPlaneTilt } from '@phosphor-icons/react';
import { api } from '@convex/_generated/api';
import { ErrorText } from '@/components/data/ErrorText';
import { isLocale } from '@/i18n';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { IconField, SubmitButton } from './fields';
import { useZodForm } from './useZodForm';

const schema = z.object({ email: z.email('email_invalid').trim().toLowerCase() });

/** Asks for a reset link by email. Always shows the same confirmation, account or not. */
export function ForgotPasswordPage() {
  const { t, i18n } = useTranslation();
  const request = useAction(api.passwordReset.requestPasswordReset);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { errors, onSubmit } = useZodForm(schema, async (data) => {
    setBusy(true);
    setError(null);
    try {
      await request({ email: data.email, locale: isLocale(i18n.language) ? i18n.language : undefined });
      setSentTo(data.email);
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  });

  return (
    <AuthLayout title={t('auth.reset.forgotTitle')}>
      {sentTo ? (
        <div className="grid justify-items-center gap-4 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
            <PaperPlaneTilt weight="duotone" className="size-8" />
          </span>
          <p className="leading-relaxed">{t('auth.reset.sent')}</p>
          <p className="rounded-full bg-muted px-4 py-1.5 text-sm" dir="ltr">
            {sentTo}
          </p>
          <p className="text-sm text-muted-foreground">{t('auth.reset.checkSpam')}</p>
          <Link to="/login" className="font-semibold text-primary hover:underline">
            {t('auth.reset.backToLogin')}
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <p className="-mt-3 text-center text-sm text-muted-foreground">{t('auth.reset.forgotHint')}</p>
          <IconField name="email" type="email" icon={EnvelopeSimple} label={t('auth.email')} autoComplete="email" error={errors.email} />
          <ErrorText code={error} />
          <SubmitButton disabled={busy}>{t('auth.reset.sendLink')}</SubmitButton>
          <p className="text-center text-sm">
            <Link to="/login" className="font-semibold text-primary hover:underline">
              {t('auth.reset.backToLogin')}
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
