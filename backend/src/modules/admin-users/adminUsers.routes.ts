import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import {
  handleCreateAdmin,
  handleListAdmins,
  handleUpdateAdminStatus,
} from '../owner/owner.controller.js';

// Owner-only compatibility alias for /api/v1/admin/users*
export async function adminUsersRoutes(app: FastifyInstance): Promise<void> {
  const preHandler = [authenticateAdmin, requireRoles(['owner'])];
  app.get('/users', { preHandler }, handleListAdmins);
  app.post('/users', { preHandler }, handleCreateAdmin);
  app.patch('/users/:id/status', { preHandler }, handleUpdateAdminStatus);
}
