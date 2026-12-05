import { createBrowserRouter } from 'react-router';
import { PageLoader } from '@/components/data/PageLoader';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { NotFound } from '@/pages/NotFound';
import { PublicPage } from '@/pages/PublicPage';

// Pages are code-split: each route downloads only what it needs.
export const router = createBrowserRouter([
  {
    HydrateFallback: PageLoader,
    children: [
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <PublicPage page="home" /> },
      { path: 'features', element: <PublicPage page="features" /> },
      { path: 'pricing', element: <PublicPage page="pricing" /> },
      { path: 'privacy', element: <PublicPage page="privacy" /> },
    ],
  },
  { path: 'login', lazy: async () => ({ Component: (await import('@/features/auth/LoginPage')).LoginPage }) },
  { path: 'onboarding', lazy: async () => ({ Component: (await import('@/features/auth/OnboardingPage')).OnboardingPage }) },
  { path: 'invite/:token', lazy: async () => ({ Component: (await import('@/features/auth/InvitePage')).InvitePage }) },
  { path: 'signup', lazy: async () => ({ Component: (await import('@/features/auth/SignupPage')).SignupPage }) },
  {
    path: 'app',
    lazy: async () => ({ Component: (await import('@/components/shell/AppLayout')).AppLayout }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import('@/features/statistics/StatisticsPage')).StatisticsPage }) },
      { path: 'orders', lazy: async () => ({ Component: (await import('@/features/orders/OrdersPage')).OrdersPage }) },
      { path: 'tracking', lazy: async () => ({ Component: (await import('@/features/tracking/TrackingPage')).TrackingPage }) },
      { path: 'validation', lazy: async () => ({ Component: (await import('@/features/validation/ValidationPage')).ValidationPage }) },
      { path: 'stock', lazy: async () => ({ Component: (await import('@/features/stock/StockPage')).StockPage }) },
      { path: 'delivery', lazy: async () => ({ Component: (await import('@/features/delivery/DeliveryPage')).DeliveryPage }) },
      {
        path: 'sales-channels',
        lazy: async () => ({ Component: (await import('@/features/sales-channels/SalesChannelsPage')).SalesChannelsPage }),
      },
      { path: 'finances', lazy: async () => ({ Component: (await import('@/features/finances/FinancesPage')).FinancesPage }) },
      { path: 'team', lazy: async () => ({ Component: (await import('@/features/team/TeamPage')).TeamPage }) },
      { path: 'settings', lazy: async () => ({ Component: (await import('@/features/settings/SettingsPage')).SettingsPage }) },
      { path: 'tutorials', lazy: async () => ({ Component: (await import('@/features/tutorials/TutorialsPage')).TutorialsPage }) },
      { path: 'ai', lazy: async () => ({ Component: (await import('@/features/ai/AiPage')).AiPage }) },
    ],
  },
  { path: '*', element: <NotFound /> },
    ],
  },
]);
