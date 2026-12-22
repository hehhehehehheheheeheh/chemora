import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import {
  handleCreateChapter,
  handleCreateLesson,
  handleDeleteChapter,
  handleDeleteLesson,
  handleGetAdminOverview,
  handleGetLessonDetail,
  handleListChapters,
  handleListLessonQuizCandidates,
  handleListLessons,
  handleUpdateChapter,
  handleUpdateLesson,
} from './adminCms.controller.js';

const CONTENT_ROLES = ['admin'] as const;
const DELETE_ROLES = ['admin'] as const;

export async function adminCmsRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/overview',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleGetAdminOverview,
  );

  app.get(
    '/chapters',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleListChapters,
  );
  app.post(
    '/chapters',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleCreateChapter,
  );
  app.put(
    '/chapters/:id',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleUpdateChapter,
  );
  app.delete(
    '/chapters/:id',
    { preHandler: [authenticateAdmin, requireRoles([...DELETE_ROLES])] },
    handleDeleteChapter,
  );

  app.get(
    '/lessons',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleListLessons,
  );
  app.get(
    '/lessons/quiz-candidates',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleListLessonQuizCandidates,
  );
  app.get(
    '/lessons/:id',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleGetLessonDetail,
  );
  app.post(
    '/lessons',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleCreateLesson,
  );
  app.put(
    '/lessons/:id',
    { preHandler: [authenticateAdmin, requireRoles([...CONTENT_ROLES])] },
    handleUpdateLesson,
  );
  app.delete(
    '/lessons/:id',
    { preHandler: [authenticateAdmin, requireRoles([...DELETE_ROLES])] },
    handleDeleteLesson,
  );
}
