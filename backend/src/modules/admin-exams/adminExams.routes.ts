import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import {
  handleCreateAdminExam,
  handleDuplicateAdminExam,
  handleGetAdminExamDetail,
  handleGetAdminExamResults,
  handleListAdminExams,
  handlePublishAdminExam,
  handleUpdateAdminExam,
} from './adminExams.controller.js';

const EXAM_ADMIN_ONLY = ['admin'] as const;

export async function adminExamsRoutes(app: FastifyInstance): Promise<void> {
  const guard = { preHandler: [authenticateAdmin, requireRoles([...EXAM_ADMIN_ONLY])] };

  app.get('/exams', guard, handleListAdminExams);
  app.get('/exams/:id', guard, handleGetAdminExamDetail);
  app.post('/exams', guard, handleCreateAdminExam);
  app.put('/exams/:id', guard, handleUpdateAdminExam);
  app.post('/exams/:id/duplicate', guard, handleDuplicateAdminExam);
  app.patch('/exams/:id/publish', guard, handlePublishAdminExam);
  app.get('/exams/:id/results', guard, handleGetAdminExamResults);
}
