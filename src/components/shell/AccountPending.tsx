import { Ban, Hourglass, LogOut } from 'lucide-react';
import { useAuthActions } from '@convex-dev/auth/react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Logo } from './Logo';

/** Shown instead of the dashboard until a platform admin approves the store, or while it is suspended. */
export function AccountPending({ status, email, store }: { status: 'pending' | 'suspended'; email: string; store: string }) {
  const { t } = useTranslation();
  const { signOut } = useAuthActions();
  const navigate = useNavigate();
  const Icon = status === 'pending' ? Hourglass : Ban;
  return (
    <div className="grid min-h-dvh place-items-center bg-muted/40 p-4">
      <Card className="w-full max-w-md">
        <CardBody className="grid justify-items-center gap-4 text-center">
          <Logo withName />
          <span className={status === 'pending' ? 'grid size-16 place-items-center rounded-full bg-amber-500/15 text-amber-600' : 'grid size-16 place-items-center rounded-full bg-destructive/15 text-destructive'}>
            <Icon className="size-8" />
          </span>
          <h1 className="text-lg font-bold">{t(`accountGate.${status}.title`)}</h1>
          <p className="text-sm text-muted-foreground">{t(`accountGate.${status}.body`)}</p>
          <p className="rounded-md bg-muted px-3 py-1.5 text-sm" dir="ltr">
            {email} · {store}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              void signOut().then(() => navigate('/login', { replace: true }));
            }}
          >
            {t('accountGate.signOut')} <LogOut />
          </Button>
        </CardBody>
      </Card>
    </div>
  );
}
