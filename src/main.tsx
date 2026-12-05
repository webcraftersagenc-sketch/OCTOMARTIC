import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { api } from '@convex/_generated/api';
import { convex } from './lib/convex';
import './i18n';
import '@fontsource-variable/readex-pro';
import './index.css';
import App from './App';
import { initTheme } from './hooks/useTheme';

initTheme();

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <ConvexAuthProvider
      client={convex}
      api={{ refreshSession: api.auth.refreshSession, signOut: api.auth.signOut, isAuthenticated: api.auth.isAuthenticated }}
    >
      <App />
    </ConvexAuthProvider>
  </StrictMode>,
);
