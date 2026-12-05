import { useConvexAuth } from 'convex/react';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { PageLoader } from '@/components/data/PageLoader';
import { useMe } from '@/hooks/useMe';

/** Gate for /app: signed in AND attached to a merchant. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const me = useMe();
  const location = useLocation();
  if (isLoading || (isAuthenticated && me === undefined)) return <PageLoader />;
  if (!isAuthenticated || me === null) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!me?.merchant) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}
