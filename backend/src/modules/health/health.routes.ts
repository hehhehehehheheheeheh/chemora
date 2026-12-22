import type { FastifyInstance } from 'fastify';
import { handleGetHealth, handleGetRegistrationStatus } from './health.controller.js';

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get('/health', handleGetHealth);
  app.get('/registration-status', handleGetRegistrationStatus);
}
