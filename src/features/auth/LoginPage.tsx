import { useState } from 'react';
import { useMutation } from 'convex/react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSignInWithUsernamePassword } from '@convex-dev/auth/methods/username-password/react';
import { api } from '@convex/_generated/api';
import { signInSchema } from '@shared/schemas/auth';
import { ErrorText } from '@/components/data/ErrorText';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput } from '@/components/ui/input';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { FieldError } from './FieldError';
import { StoreField } from './StoreField';
import { useZodForm } from './useZodForm';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/app';
  const { signIn, pending } = useSignInWithUsernamePassword(api.auth);
  const selectStore = useMutation(api.merchants.selectStore);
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
      await selectStore({ store: data.store });
      void navigate(from, { replace: true });
    } catch (e) {
      setServerError(errorCode(e));
    }
  });

  return (
    <AuthLayout title={t('auth.signIn')}>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="text-sm font-medium">{t('auth.email')}</label>
          <Input id="email" name="email" type="email" autoComplete="email" dir="ltr" aria-invalid={errors.email ? true : undefined} />
          <FieldError code={errors.email} />
        </div>
        <StoreField error={errors.store} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className="text-sm font-medium">{t('auth.password')}</label>
          <PasswordInput id="password" name="password" autoComplete="current-password" />
          <FieldError code={errors.password} />
        </div>
        <ErrorText code={serverError} />
        <Button type="submit" size="lg" variant="outline" className="border-2 border-primary" disabled={pending}>
          {t('auth.signIn')}
        </Button>
        <p className="text-sm">
          {t('auth.noAccount')}{' '}
          <Link to="/signup" state={location.state} className="font-medium underline">{t('auth.signUpHere')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
