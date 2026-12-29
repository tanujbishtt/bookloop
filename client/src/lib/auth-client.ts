import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  // Same-origin: Vite proxies /api in dev, Express serves client/dist in prod.
  basePath: '/api/auth',
});
