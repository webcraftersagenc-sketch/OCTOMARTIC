import { useState } from 'react';
import { useMutation } from 'convex/react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSignInWithUsernamePassword } from '@convex-dev/auth/methods/username-password/react';
import { api } from '@convex/_generated/api';
import { signInSchema } from '@shared/schemas/auth';
import { ErrorText } from '@/components/data/ErrorText';
import { EnvelopeSimple, Lock } from '@phosphor-icons/react';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { IconField, SubmitButton } from './fields';
import { useZodForm } from './useZodForm';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const ensureActiveStore = useMutation(api.merchants.ensureActiveStore);
  const [serverError, setServerError] = useState<string | null>(null);

  const { errors, onSubmit } = useZodForm(signInSchema, async (data) => {
    setServerError(null);
    const res = await signIn({ username: data.email, password: data.password });
    if (res.status !== 'complete') {
      setServerError(res.userError.error);
      return;
    }
    if (from.startsWith('/invite/')) {
      void navigate(from, { replace: true });
      return;
    }
    try {
      // Opens the user's own store; no store name to type.
      await ensureActiveStore({});
      void navigate(from, { replace: true });
    } catch (e) {
      setServerError(errorCode(e));
    }
  });

  return (
    <AuthLayout title={t('auth.signIn')}>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <IconField name="email" type="email" icon={EnvelopeSimple} label={t('auth.email')} autoComplete="email" error={errors.email} />
        <IconField name="password" type="password" icon={Lock} label={t('auth.password')} autoComplete="current-password" error={errors.password} />
        <p className="-mt-1 text-end text-sm">
          <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
            {t('auth.forgotPassword')}
          </Link>
        </p>
        <ErrorText code={serverError} />
        <SubmitButton disabled={pending}>{t('auth.signIn')}</SubmitButton>
        <p className="text-center text-sm">
          {t('auth.noAccount')}{' '}
          <Link to="/signup" state={location.state} className="font-semibold text-primary hover:underline">{t('auth.signUpHere')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
