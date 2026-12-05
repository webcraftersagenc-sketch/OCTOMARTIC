import { useState } from 'react';
import { useConvexAuth, useMutation } from 'convex/react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { api } from '@convex/_generated/api';
import { signUpSchema } from '@shared/schemas/auth';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { useMe } from '@/hooks/useMe';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';
import { PhoneField, TextField } from './SignupPage';
import { StoreField } from './StoreField';
import { useZodForm } from './useZodForm';

const onboardingSchema = z.object({
  firstName: signUpSchema.shape.firstName,
  lastName: signUpSchema.shape.lastName,
  phone: signUpSchema.shape.phone,
  store: signUpSchema.shape.store,
});

/** For signed-in users without a store (e.g. store creation failed after sign-up). */
export function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useMe();
  const createMerchant = useMutation(api.merchants.createMerchant);
  const [serverError, setServerError] = useState<string | null>((location.state as { error?: string } | null)?.error ?? null);

  const { errors, onSubmit } = useZodForm(onboardingSchema, async (data) => {
    setServerError(null);
    try {
      await createMerchant({ ...data, email: me?.user.email ?? '' });
      void navigate('/app', { replace: true });
    } catch (e) {
      setServerError(errorCode(e));
    }
  });

  if (isLoading || (isAuthenticated && me === undefined)) return <PageLoader />;
  if (!isAuthenticated || !me) return <Navigate to="/login" replace />;
  if (me.merchant) return <Navigate to="/app" replace />;

  return (
    <AuthLayout title={t('onboarding.title')}>
      <p className="-mt-3 mb-5 text-center text-sm text-muted-foreground">{t('onboarding.subtitle')}</p>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <TextField name="firstName" label={t('auth.firstName')} autoComplete="given-name" error={errors.firstName} />
          <TextField name="lastName" label={t('auth.lastName')} autoComplete="family-name" error={errors.lastName} />
        </div>
        <PhoneField error={errors.phone} />
        <StoreField error={errors.store} />
        <ErrorText code={serverError} />
        <Button type="submit" size="lg">{t('onboarding.submit')}</Button>
      </form>
    </AuthLayout>
  );
}
