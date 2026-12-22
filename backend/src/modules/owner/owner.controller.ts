import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  assignLegacyContentBodySchema,
  createAdminBodySchema,
  entityIdParamSchema,
  ownerSettingsPatchSchema,
  pageQuerySchema,
  statusToggleBodySchema,
} from './owner.schema.js';
import {
  assignLegacyContentForOwner,
  createAdminForOwner,
  getLegacyAssignmentsForOwner,
  getOwnerOverview,
  getSettingsForOwner,
  listAdminsForOwner,
  listAuditLogsForOwner,
  listStudentsForOwner,
  patchSettingsForOwner,
  updateAdminStatusForOwner,
  updateStudentStatusForOwner,
} from './owner.service.js';

function actorFromRequest(request: FastifyRequest) {
  const adminUser = request.adminUser!;
  return { id: adminUser.id, username: adminUser.username };
}

export async function handleOwnerOverview(_request: FastifyRequest, reply: FastifyReply) {
  const data = await getOwnerOverview();
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleListAdmins(request: FastifyRequest, reply: FastifyReply) {
  const { page } = pageQuerySchema.parse(request.query);
  reply.header('Cache-Control', 'no-store').status(200).send({ data: listAdminsForOwner(page) });
}

export async function handleCreateAdmin(request: FastifyRequest, reply: FastifyReply) {
  const body = createAdminBodySchema.parse(request.body);
  const actor = actorFromRequest(request);
  const user = await createAdminForOwner(body, actor);
  request.log.info({ actorId: actor.id, targetId: user.id, role: user.role }, 'owner.admin.created');
  reply.status(201).send({ data: user });
}

export async function handleUpdateAdminStatus(request: FastifyRequest, reply: FastifyReply) {
  const { id } = entityIdParamSchema.parse(request.params);
  const { is_active } = statusToggleBodySchema.parse(request.body);
  const actor = actorFromRequest(request);
  const user = updateAdminStatusForOwner(id, is_active, actor);
  request.log.info({ actorId: actor.id, targetId: id, is_active }, 'owner.admin.status');
  reply.status(200).send({ data: user });
}

export async function handleListStudents(request: FastifyRequest, reply: FastifyReply) {
  const { page } = pageQuerySchema.parse(request.query);
  reply.header('Cache-Control', 'no-store').status(200).send({ data: listStudentsForOwner(page) });
}

export async function handleUpdateStudentStatus(request: FastifyRequest, reply: FastifyReply) {
  const { id } = entityIdParamSchema.parse(request.params);
  const { is_active } = statusToggleBodySchema.parse(request.body);
  const actor = actorFromRequest(request);
  const student = updateStudentStatusForOwner(id, is_active, actor);
  request.log.info({ actorId: actor.id, targetId: id, is_active }, 'owner.student.status');
  reply.status(200).send({ data: student });
}

export async function handleGetLegacyAssignments(_request: FastifyRequest, reply: FastifyReply) {
  reply
    .header('Cache-Control', 'no-store')
    .status(200)
    .send({ data: getLegacyAssignmentsForOwner() });
}

export async function handleAssignLegacyContent(request: FastifyRequest, reply: FastifyReply) {
  const body = assignLegacyContentBodySchema.parse(request.body);
  const actor = actorFromRequest(request);
  const data = assignLegacyContentForOwner(body, actor);
  request.log.info(
    { actorId: actor.id, kind: body.kind, targetId: body.id, instructorId: body.instructor_id },
    'owner.legacy.assigned',
  );
  reply.status(200).send({ data });
}

export async function handleGetOwnerSettings(_request: FastifyRequest, reply: FastifyReply) {
  reply.header('Cache-Control', 'no-store').status(200).send({ data: getSettingsForOwner() });
}

export async function handlePatchOwnerSettings(request: FastifyRequest, reply: FastifyReply) {
  const body = ownerSettingsPatchSchema.parse(request.body);
  const actor = actorFromRequest(request);
  const data = patchSettingsForOwner(body, actor);
  reply.status(200).send({ data });
}

export async function handleListAuditLogs(request: FastifyRequest, reply: FastifyReply) {
  const { page } = pageQuerySchema.parse(request.query);
  reply.header('Cache-Control', 'no-store').status(200).send({ data: listAuditLogsForOwner(page) });
}
