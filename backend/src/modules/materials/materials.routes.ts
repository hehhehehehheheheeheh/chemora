import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleCreateAdminMaterial,
  handleDeleteAdminMaterial,
  handleGetAdminMaterialDetail,
  handleGetAdminMaterialFile,
  handleGetStudentMaterialDetail,
  handleGetStudentMaterialFile,
  handleListAdminMaterials,
  handleListStudentMaterials,
  handlePublishAdminMaterial,
  handleUpdateAdminMaterial,
} from './materials.controller.js';
import { MATERIAL_UPLOAD_BODY_LIMIT } from './materials.schema.js';

export async function adminMaterialsRoutes(app: FastifyInstance): Promise<void> {
  const adminOnly = [authenticateAdmin, requireRoles(['admin'])];

  app.get('/materials', { preHandler: adminOnly }, handleListAdminMaterials);
  app.get('/materials/:id', { preHandler: adminOnly }, handleGetAdminMaterialDetail);

  // Auth + RBAC run in onRequest BEFORE Fastify parses the 15 MiB JSON payload
  app.post(
    '/materials',
    {
      bodyLimit: MATERIAL_UPLOAD_BODY_LIMIT,
      onRequest: adminOnly,
    },
    handleCreateAdminMaterial,
  );

  app.put(
    '/materials/:id',
    {
      bodyLimit: MATERIAL_UPLOAD_BODY_LIMIT,
      onRequest: adminOnly,
    },
    handleUpdateAdminMaterial,
  );

  app.patch('/materials/:id/publish', { preHandler: adminOnly }, handlePublishAdminMaterial);
  app.delete('/materials/:id', { preHandler: adminOnly }, handleDeleteAdminMaterial);
  app.get('/materials/:id/file', { preHandler: adminOnly }, handleGetAdminMaterialFile);
}

export async function studentMaterialsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/materials', { preHandler: [authenticateStudent] }, handleListStudentMaterials);
  app.get('/materials/:id', { preHandler: [authenticateStudent] }, handleGetStudentMaterialDetail);
  app.get('/materials/:id/file', { preHandler: [authenticateStudent] }, handleGetStudentMaterialFile);
}
