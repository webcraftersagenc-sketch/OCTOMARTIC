import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { signInSchema } from '@shared/schemas/auth';
import { Button } from '@/components/ui/button';
import { Input, PasswordInput } from '@/components/ui/input';
import { AuthLayout } from './AuthLayout';
import { FieldError } from './FieldError';
import { StoreField } from './StoreField';
import { useZodForm } from './useZodForm';

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // TODO(M1): call Convex Auth sign-in instead of navigating.
  const { errors, onSubmit } = useZodForm(signInSchema, () => void navigate('/app'));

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
        <p className="text-sm">
          {t('auth.forgotPassword')}{' '}
          <a href="#reset" className="font-medium underline">{t('auth.resetNow')}</a>
        </p>
        <Button type="submit" size="lg" variant="outline" className="border-2 border-primary">
          {t('auth.signIn')}
        </Button>
        <p className="text-xs text-muted-foreground">{t('auth.demoNotice')}</p>
        <p className="text-sm">
          {t('auth.noAccount')}{' '}
          <Link to="/signup" className="font-medium underline">{t('auth.signUpHere')}</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
