import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { signUpSchema } from '@shared/schemas/auth';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput } from '@/components/ui/input';
import { AuthLayout } from './AuthLayout';
import { FieldError } from './FieldError';
import { StoreField } from './StoreField';
import { useZodForm } from './useZodForm';

export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // TODO(M1): call Convex Auth sign-up + create merchant instead of navigating.
  const { errors, onSubmit } = useZodForm(signUpSchema, () => void navigate('/app'));

  return (
    <AuthLayout title={t('auth.signUp')}>
      <form noValidate onSubmit={onSubmit} className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <TextField name="firstName" label={t('auth.firstName')} autoComplete="given-name" error={errors.firstName} />
          <TextField name="lastName" label={t('auth.lastName')} autoComplete="family-name" error={errors.lastName} />
        </div>
        <TextField name="email" type="email" dir="ltr" label={t('auth.email')} autoComplete="email" error={errors.email} />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="phone" className="text-sm font-medium">{t('auth.phone')}</label>
          <div dir="ltr" className="flex h-10 overflow-hidden rounded-md border border-input focus-within:border-primary">
            <span className="grid place-items-center bg-muted px-3 text-sm">🇩🇿 +213</span>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="0551 23 45 67" className="min-w-0 flex-1 bg-background px-3 text-sm outline-none" />
          </div>
          <FieldError code={errors.phone} />
        </div>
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
        <Button type="submit" size="lg" variant="outline" className="border-2 border-primary">
          {t('auth.signUp')}
        </Button>
        <p className="text-xs text-muted-foreground">{t('auth.demoNotice')}</p>
        <p className="text-sm">
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="font-medium underline">{t('auth.signInHere')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

function TextField({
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
