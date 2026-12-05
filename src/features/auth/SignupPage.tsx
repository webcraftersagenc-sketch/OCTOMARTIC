import { useState } from 'react';
import { useMutation } from 'convex/react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useSignUpWithUsernamePassword } from '@convex-dev/auth/methods/username-password/react';
import { api } from '@convex/_generated/api';
import { inviteSignUpSchema, signUpSchema } from '@shared/schemas/auth';
import { ErrorText } from '@/components/data/ErrorText';
import { EnvelopeSimple, Lock, LockKey, Phone, User } from '@phosphor-icons/react';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { IconField, StoreField, SubmitButton } from './fields';
import { useZodForm } from './useZodForm';

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const inviteFrom = (location.state as { from?: string } | null)?.from;
  const { signUp, pending } = useSignUpWithUsernamePassword(api.auth);
  const createMerchant = useMutation(api.merchants.createMerchant);
  const updateProfile = useMutation(api.users.updateProfile);
  const invited = inviteFrom?.startsWith('/invite/') ?? false;
  const [serverError, setServerError] = useState<string | null>(null);

  const { errors, onSubmit } = useZodForm(invited ? inviteSignUpSchema : signUpSchema, async (data) => {
    setServerError(null);
    const res = await signUp({ username: data.email, password: data.password });
    if (res.status !== 'complete') {
      setServerError(res.userError.error);
      return;
    }
    // Joining via an invite link: no store to create.
    if (invited && inviteFrom) {
      // Save their name and phone so the team list and agent stats show who they are.
      await updateProfile({ firstName: data.firstName, lastName: data.lastName, phone: data.phone }).catch(() => undefined);
      void navigate(inviteFrom, { replace: true });
      return;
    }
    try {
      await createMerchant({ store: data.store ?? '', email: data.email, firstName: data.firstName, lastName: data.lastName, phone: data.phone });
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
        <NameFields errors={errors} />
        <IconField name="email" type="email" icon={EnvelopeSimple} label={t('auth.email')} autoComplete="email" error={errors.email} />
        <PhoneField error={errors.phone} />
        {invited ? null : <StoreField error={errors.store} />}
        <div className="grid gap-4 sm:grid-cols-2">
          <IconField name="password" type="password" icon={Lock} label={t('auth.password')} autoComplete="new-password" error={errors.password} />
          <IconField name="confirmPassword" type="password" icon={LockKey} label={t('auth.confirmPassword')} autoComplete="new-password" error={errors.confirmPassword} />
        </div>
        <ErrorText code={serverError} />
        <SubmitButton disabled={pending}>{t('auth.signUp')}</SubmitButton>
        <p className="text-center text-sm">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" state={location.state} className="font-semibold text-primary hover:underline">{t('auth.signInHere')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export function NameFields({ errors }: { errors: Partial<Record<string, string>> }) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3">
      <IconField name="firstName" icon={User} label={t('auth.firstName')} autoComplete="given-name" error={errors.firstName} />
      <IconField name="lastName" icon={User} label={t('auth.lastName')} autoComplete="family-name" error={errors.lastName} />
    </div>
  );
}

export function PhoneField({ error }: { error?: string }) {
  const { t } = useTranslation();
  return <IconField name="phone" type="tel" inputMode="tel" icon={Phone} label={t('auth.phone')} autoComplete="tel-national" dir="ltr" error={error} />;
}
