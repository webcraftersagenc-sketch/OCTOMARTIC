import { useState } from 'react';
import { useMutation } from 'convex/react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSignUpWithUsernamePassword } from '@convex-dev/auth/methods/username-password/react';
import { api } from '@convex/_generated/api';
import { signUpSchema } from '@shared/schemas/auth';
import { ErrorText } from '@/components/data/ErrorText';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput } from '@/components/ui/input';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { FieldError } from './FieldError';
import { StoreField } from './StoreField';
import { useZodForm } from './useZodForm';

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const inviteFrom = (location.state as { from?: string } | null)?.from;
  const { signUp, pending } = useSignUpWithUsernamePassword(api.auth);
  const createMerchant = useMutation(api.merchants.createMerchant);
  const [serverError, setServerError] = useState<string | null>(null);

  const { errors, onSubmit } = useZodForm(signUpSchema, async (data) => {
    setServerError(null);
    const res = await signUp({ username: data.email, password: data.password });
    if (res.status !== 'complete') {
      setServerError(res.userError.error);
      return;
    }
    // Joining via an invite link: no store to create.
    if (inviteFrom?.startsWith('/invite/')) {
      void navigate(inviteFrom, { replace: true });
      return;
    }
    try {
      await createMerchant({ store: data.store, email: data.email, firstName: data.firstName, lastName: data.lastName, phone: data.phone });
      void navigate('/app', { replace: true });
    } catch (e) {
      // Account exists now; let them finish on the onboarding page.
      setServerError(errorCode(e));
      void navigate('/onboarding', { replace: true, state: { error: errorCode(e) } });
    }
  });

  return (
    <AuthLayout title={t('auth.signUp')}>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <TextField name="firstName" label={t('auth.firstName')} autoComplete="given-name" error={errors.firstName} />
          <TextField name="lastName" label={t('auth.lastName')} autoComplete="family-name" error={errors.lastName} />
        </div>
        <TextField name="email" type="email" dir="ltr" label={t('auth.email')} autoComplete="email" error={errors.email} />
        <PhoneField error={errors.phone} />
        <StoreField error={errors.store} />
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="password" className="text-sm font-medium">{t('auth.password')}</label>
            <PasswordInput id="password" name="password" autoComplete="new-password" />
            <FieldError code={errors.password} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="confirmPassword" className="text-sm font-medium">{t('auth.confirmPassword')}</label>
            <PasswordInput id="confirmPassword" name="confirmPassword" autoComplete="new-password" />
            <FieldError code={errors.confirmPassword} />
          </div>
        </div>
        <ErrorText code={serverError} />
        <Button type="submit" size="lg" variant="outline" className="border-2 border-primary" disabled={pending}>
          {t('auth.signUp')}
        </Button>
        <p className="text-sm">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" state={location.state} className="font-medium underline">{t('auth.signInHere')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function PhoneField({ error }: { error?: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="phone" className="text-sm font-medium">{t('auth.phone')}</label>
      <div dir="ltr" className="flex h-10 overflow-hidden rounded-md border border-input focus-within:border-primary">
        <span className="grid place-items-center bg-muted px-3 text-sm">+213</span>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="0551 23 45 67" className="min-w-0 flex-1 bg-background px-3 text-sm outline-none" />
      </div>
      <FieldError code={error} />
    </div>
  );
}

export function TextField({
  name,
  label,
  error,
  ...props
}: { name: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">{label}</label>
      <Input id={name} name={name} aria-invalid={error ? true : undefined} {...props} />
      <FieldError code={error} />
    </div>
  );
}
