import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env.js';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleStudentLogout,
  handleStudentMe,
  handleStudentProfileUpdate,
  handleStudentRegister,
} from './studentAuth.controller.js';

export async function studentAuthRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    '/register',
    {
      config: {
        rateLimit: {
          max: env.LOGIN_RATE_LIMIT_MAX,
          timeWindow: env.LOGIN_RATE_LIMIT_WINDOW_MS,
        },
      },
    },
    handleStudentRegister,
  );

  app.post('/logout', { preHandler: [authenticateStudent] }, handleStudentLogout);
  app.get('/me', { preHandler: [authenticateStudent] }, handleStudentMe);
  app.patch('/profile', { preHandler: [authenticateStudent] }, handleStudentProfileUpdate);
}
