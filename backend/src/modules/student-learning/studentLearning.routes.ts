import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleGetGradeChapters,
  handleGetLessonDetail,
  handleGetStudentDashboard,
  handleUpdateLessonProgress,
} from './studentLearning.controller.js';

export async function studentLearningRoutes(app: FastifyInstance): Promise<void> {
  app.get('/dashboard', { preHandler: [authenticateStudent] }, handleGetStudentDashboard);
  app.get('/grades/:gradeId/chapters', { preHandler: [authenticateStudent] }, handleGetGradeChapters);
  app.get('/lessons/:slug', { preHandler: [authenticateStudent] }, handleGetLessonDetail);
  app.post(
    '/lessons/:lessonId/progress',
    { preHandler: [authenticateStudent] },
    handleUpdateLessonProgress,
  );
}
