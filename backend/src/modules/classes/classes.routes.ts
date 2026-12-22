import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleCreateAdminClass,
  handleCreateAdminClassAssignment,
  handleDeleteAdminClassAssignment,
  handleGetAdminAssignmentReport,
  handleGetAdminClassDetail,
  handleGetStudentClassDetail,
  handleJoinStudentClass,
  handleListAdminClasses,
  handleListStudentClasses,
  handleRemoveAdminClassMember,
  handleStartStudentAssignmentAttempt,
  handleUpdateAdminAssignmentFeedback,
  handleUpdateAdminClass,
} from './classes.controller.js';

export async function adminClassesRoutes(app: FastifyInstance): Promise<void> {
  const adminOnly = [authenticateAdmin, requireRoles(['admin'])];

  app.get('/classes', { preHandler: adminOnly }, handleListAdminClasses);
  app.post('/classes', { preHandler: adminOnly }, handleCreateAdminClass);
  app.get('/classes/:id', { preHandler: adminOnly }, handleGetAdminClassDetail);
  app.patch('/classes/:id', { preHandler: adminOnly }, handleUpdateAdminClass);
  app.delete('/classes/:id/members/:studentId', { preHandler: adminOnly }, handleRemoveAdminClassMember);
  app.post('/classes/:id/assignments', { preHandler: adminOnly }, handleCreateAdminClassAssignment);
  app.delete(
    '/classes/:id/assignments/:assignmentId',
    { preHandler: adminOnly },
    handleDeleteAdminClassAssignment,
  );
  app.get(
    '/classes/:id/assignments/:assignmentId/report',
    { preHandler: adminOnly },
    handleGetAdminAssignmentReport,
  );
  app.patch(
    '/classes/:id/assignments/:assignmentId/feedback/:studentId',
    { preHandler: adminOnly },
    handleUpdateAdminAssignmentFeedback,
  );
}

export async function studentClassesRoutes(app: FastifyInstance): Promise<void> {
  const studentOnly = [authenticateStudent];

  app.get('/classes', { preHandler: studentOnly }, handleListStudentClasses);
  app.post('/classes/join', { preHandler: studentOnly }, handleJoinStudentClass);
  app.get('/classes/:id', { preHandler: studentOnly }, handleGetStudentClassDetail);
  app.post(
    '/classes/:id/assignments/:assignmentId/start',
    { preHandler: studentOnly },
    handleStartStudentAssignmentAttempt,
  );
}
