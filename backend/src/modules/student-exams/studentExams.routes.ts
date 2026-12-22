import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleGetActiveAttempt,
  handleGetAttemptResult,
  handleListStudentAttempts,
  handleListStudentExams,
  handleSaveExamAttemptDraft,
  handleStartExamAttempt,
  handleSubmitExamAttempt,
} from './studentExams.controller.js';

export async function studentExamsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/exams', { preHandler: [authenticateStudent] }, handleListStudentExams);
  app.get('/attempts', { preHandler: [authenticateStudent] }, handleListStudentAttempts);
  app.post(
    '/exams/:examId/attempts',
    { preHandler: [authenticateStudent] },
    handleStartExamAttempt,
  );
  app.get('/attempts/:attemptId', { preHandler: [authenticateStudent] }, handleGetActiveAttempt);
  app.patch(
    '/attempts/:attemptId/draft',
    { preHandler: [authenticateStudent] },
    handleSaveExamAttemptDraft,
  );
  app.post(
    '/attempts/:attemptId/submit',
    { preHandler: [authenticateStudent] },
    handleSubmitExamAttempt,
  );
  app.get(
    '/attempts/:attemptId/result',
    { preHandler: [authenticateStudent] },
    handleGetAttemptResult,
  );
}
