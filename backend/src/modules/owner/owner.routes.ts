import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import {
  handleAssignLegacyContent,
  handleCreateAdmin,
  handleGetLegacyAssignments,
  handleGetOwnerSettings,
  handleListAdmins,
  handleListAuditLogs,
  handleListStudents,
  handleOwnerOverview,
  handlePatchOwnerSettings,
  handleUpdateAdminStatus,
  handleUpdateStudentStatus,
} from './owner.controller.js';

export async function ownerRoutes(app: FastifyInstance): Promise<void> {
  const ownerOnly = [authenticateAdmin, requireRoles(['owner'])];

  app.get('/overview', { preHandler: ownerOnly }, handleOwnerOverview);

  app.get('/users', { preHandler: ownerOnly }, handleListAdmins);
  app.post('/users', { preHandler: ownerOnly }, handleCreateAdmin);
  app.patch('/users/:id/status', { preHandler: ownerOnly }, handleUpdateAdminStatus);

  app.get('/students', { preHandler: ownerOnly }, handleListStudents);
  app.patch('/students/:id/status', { preHandler: ownerOnly }, handleUpdateStudentStatus);

  app.get('/assignments', { preHandler: ownerOnly }, handleGetLegacyAssignments);
  app.post('/assignments', { preHandler: ownerOnly }, handleAssignLegacyContent);

  app.get('/settings', { preHandler: ownerOnly }, handleGetOwnerSettings);
  app.patch('/settings', { preHandler: ownerOnly }, handlePatchOwnerSettings);

  app.get('/audit-logs', { preHandler: ownerOnly }, handleListAuditLogs);
}
