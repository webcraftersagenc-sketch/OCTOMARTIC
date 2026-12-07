import { useState } from 'react';
import { useMutation } from 'convex/react';
import { Link, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { CheckCircle, Lock } from '@phosphor-icons/react';
import { api } from '@convex/_generated/api';
import { ErrorText } from '@/components/data/ErrorText';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { IconField, SubmitButton } from './fields';
import { useZodForm } from './useZodForm';

const schema = z
  .object({
    password: z.string().min(8, 'password_too_short').max(128),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'password_mismatch' });

/** Opened from the emailed link (?token=...): choose a new password. */
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const reset = useMutation(api.passwordReset.resetPasswordWithToken);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(token ? null : 'reset_link_invalid');

  const { errors, onSubmit } = useZodForm(schema, async (data) => {
    setBusy(true);
    setError(null);
    try {
      await reset({ token, password: data.password });
      setDone(true);
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  });

  return (
    <AuthLayout title={t('auth.reset.newTitle')}>
      {done ? (
        <div className="grid justify-items-center gap-4 text-center">
          <CheckCircle weight="duotone" className="size-16 text-success" />
          <p>{t('auth.reset.done')}</p>
          <Link to="/login" className="font-semibold text-primary hover:underline">
            {t('auth.signIn')}
          </Link>
        </div>
      ) : (
        <form noValidate onSubmit={onSubmit} className="grid gap-4">
          <IconField name="password" type="password" icon={Lock} label={t('auth.reset.newPassword')} autoComplete="new-password" error={errors.password} />
          <IconField name="confirmPassword" type="password" icon={Lock} label={t('auth.confirmPassword')} autoComplete="new-password" error={errors.confirmPassword} />
          <ErrorText code={error} />
          {error === 'reset_link_invalid' ? (
            <p className="text-center text-sm">
              <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
                {t('auth.reset.requestNew')}
              </Link>
            </p>
          ) : null}
          <SubmitButton disabled={busy || !token}>{t('auth.reset.save')}</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
