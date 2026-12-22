import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleGetMistakeSolution,
  handleListStudentMistakes,
  handleRetryMistake,
  handleUpdateMistakeStatus,
} from './studentMistakes.controller.js';

export async function studentMistakesRoutes(app: FastifyInstance): Promise<void> {
  app.get('/mistakes', { preHandler: [authenticateStudent] }, handleListStudentMistakes);
  app.get(
    '/mistakes/:questionId/solution',
    { preHandler: [authenticateStudent] },
    handleGetMistakeSolution,
  );
  app.patch(
    '/mistakes/:questionId',
    { preHandler: [authenticateStudent] },
    handleUpdateMistakeStatus,
  );
  app.post(
    '/mistakes/:questionId/retry',
    { preHandler: [authenticateStudent] },
    handleRetryMistake,
  );
}
