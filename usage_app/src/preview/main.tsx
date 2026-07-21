import { createRoot } from 'react-dom/client';

import App from '@/App';
import { AuthProvider } from '@/hooks/AuthContext';
import { type AuthUser, type IAuthService } from '@/services/IAuthService';
import { __setRayfinClientForPreview } from '@/services/rayfinClient';

import { createMockRayfinClient } from './mockRayfinClient';

import '@/main.css';

// Wire the whole app to an in-memory backend — no Fabric, no DAB, no network.
__setRayfinClientForPreview(createMockRayfinClient());

const DEV_USER: AuthUser = {
  id: 'dev-user',
  email: 'dev@contoso.com',
  name: 'Dev User',
};

/** Pre-authenticated auth service so the preview opens straight into the app. */
const previewAuth: IAuthService = {
  fabricAuthEnabled: false,
  async signIn() {
    return DEV_USER;
  },
  async signOut() {
    /* no-op */
  },
  async getCurrentUser() {
    return DEV_USER;
  },
  async initEmbeddedAuth() {
    return null;
  },
};

createRoot(document.getElementById('root')!).render(
  <AuthProvider authService={previewAuth}>
    <App />
  </AuthProvider>
);
