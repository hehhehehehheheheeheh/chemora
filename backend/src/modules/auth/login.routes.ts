import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { handleUnifiedLogin } from './login.controller.js';

export interface UnifiedLoginRoutesOptions {
  sharedLoginLimit: preHandlerAsyncHookHandler;
}

export async function unifiedLoginRoutes(
  app: FastifyInstance,
  options: UnifiedLoginRoutesOptions,
): Promise<void> {
  app.post(
    '/login',
    {
      config: { rateLimit: false },
      onRequest: [options.sharedLoginLimit],
    },
    handleUnifiedLogin,
  );
}
