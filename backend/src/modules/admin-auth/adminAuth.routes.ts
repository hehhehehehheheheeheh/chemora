import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import { handleChangePassword, handleLogin, handleLogout, handleMe } from './adminAuth.controller.js';

export interface AdminAuthRoutesOptions {
  sharedLoginLimit: preHandlerAsyncHookHandler;
}

export async function adminAuthRoutes(
  app: FastifyInstance,
  options: AdminAuthRoutesOptions,
): Promise<void> {
  app.post(
    '/auth/login',
    {
      config: { rateLimit: false },
      onRequest: [options.sharedLoginLimit],
    },
    handleLogin,
  );

  const sessionOnly = [
    authenticateAdmin,
    requireRoles(['owner', 'admin'], { allowTemporary: true }),
  ];
  app.post('/auth/change-password', {
    preHandler: sessionOnly,
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, handleChangePassword);

  app.post(
    '/auth/logout',
    {
      preHandler: sessionOnly,
    },
    handleLogout,
  );

  app.get(
    '/auth/me',
    {
      preHandler: sessionOnly,
    },
    handleMe,
  );
}
