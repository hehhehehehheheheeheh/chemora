import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import { handlePresignMedia } from './adminMedia.controller.js';

export async function adminMediaRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/media/presign',
    {
      preHandler: [authenticateAdmin, requireRoles(['admin'])],
    },
    handlePresignMedia,
  );
}
