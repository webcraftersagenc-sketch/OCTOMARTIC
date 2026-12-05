import { useState } from 'react';
import { useConvexAuth, useMutation } from 'convex/react';
import { Link, useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { api } from '@convex/_generated/api';
import { ErrorText } from '@/components/data/ErrorText';
import { PageLoader } from '@/components/data/PageLoader';
import { Button } from '@/components/ui/button';
import { errorCode } from '@/lib/errors';
import { AuthLayout } from './AuthLayout';

export function InvitePage() {
  const { t } = useTranslation();
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { isLoading, isAuthenticated } = useConvexAuth();
  const accept = useMutation(api.members.acceptInvitation);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const from = { from: `/invite/${token}` };

  if (isLoading) return <PageLoader />;
  return (
    <AuthLayout title={t('invite.title')}>
      {isAuthenticated ? (
        <div className="grid gap-4">
          <ErrorText code={error} />
          <Button
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await accept({ token });
                void navigate('/app', { replace: true });
              } catch (e) {
                setError(errorCode(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('invite.accept')}
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 text-center">
          <p className="text-sm text-muted-foreground">{t('invite.needAccount')}</p>
          <div className="flex justify-center gap-3">
            <Link to="/login" state={from} className="rounded-md border px-4 py-2 text-sm font-medium">{t('auth.signIn')}</Link>
            <Link to="/signup" state={from} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{t('auth.signUp')}</Link>
          </div>
        </div>
      )}
    </AuthLayout>
  );
}
