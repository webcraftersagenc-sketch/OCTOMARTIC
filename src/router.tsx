import { createBrowserRouter } from 'react-router';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { NotFound } from '@/pages/NotFound';
import { PublicPage } from '@/pages/PublicPage';

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <PublicPage page="home" /> },
      { path: 'features', element: <PublicPage page="features" /> },
      { path: 'pricing', element: <PublicPage page="pricing" /> },
      { path: 'privacy', element: <PublicPage page="privacy" /> },
      { path: 'login', element: <PublicPage page="signIn" /> },
      { path: 'signup', element: <PublicPage page="signUp" /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);
