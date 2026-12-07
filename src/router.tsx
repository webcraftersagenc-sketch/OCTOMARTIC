import { createBrowserRouter, Navigate } from 'react-router';
import { PageLoader } from '@/components/data/PageLoader';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { NotFound } from '@/pages/NotFound';

// Pages are code-split: each route downloads only what it needs.
export const router = createBrowserRouter([
  {
    HydrateFallback: PageLoader,
    children: [
  {
    element: <PublicLayout />,
    children: [
      { index: true, lazy: async () => ({ Component: (await import('@/features/public/HomePage')).HomePage }) },
      { path: 'features', lazy: async () => ({ Component: (await import('@/features/public/FeaturesPage')).FeaturesPage }) },
      { path: 'pricing', lazy: async () => ({ Component: (await import('@/features/public/PricingPage')).PricingPage }) },
      { path: 'privacy', lazy: async () => ({ Component: (await import('@/features/public/PrivacyPage')).PrivacyPage }) },
    ],
  },
  { path: 'login', lazy: async () => ({ Component: (await import('@/features/auth/LoginPage')).LoginPage }) },
  { path: 'onboarding', lazy: async () => ({ Component: (await import('@/features/auth/OnboardingPage')).OnboardingPage }) },
  { path: 'invite/:token', lazy: async () => ({ Component: (await import('@/features/auth/InvitePage')).InvitePage }) },
  { path: 'signup', lazy: async () => ({ Component: (await import('@/features/auth/SignupPage')).SignupPage }) },
  { path: 'forgot-password', lazy: async () => ({ Component: (await import('@/features/auth/ForgotPasswordPage')).ForgotPasswordPage }) },
  { path: 'reset-password', lazy: async () => ({ Component: (await import('@/features/auth/ResetPasswordPage')).ResetPasswordPage }) },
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
      { path: 'labels', lazy: async () => ({ Component: (await import('@/features/labels/LabelsPage')).LabelsPage }) },
      { path: 'admin', lazy: async () => ({ Component: (await import('@/features/admin/AdminPage')).AdminPage }) },
      { path: 'admin/payments', element: <Navigate to="/app/admin?tab=payments" replace /> },
      { path: 'ai', lazy: async () => ({ Component: (await import('@/features/ai/AiPage')).AiPage }) },
    ],
  },
  { path: '*', element: <NotFound /> },
    ],
  },
]);
