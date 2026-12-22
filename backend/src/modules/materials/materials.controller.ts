import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  createMaterialBodySchema,
  listMaterialsQuerySchema,
  materialIdParamSchema,
  publishMaterialBodySchema,
  updateMaterialBodySchema,
} from './materials.schema.js';
import {
  createAdminMaterial,
  deleteAdminMaterial,
  getAdminMaterialDetail,
  getAdminMaterialFile,
  getAdminMaterialsList,
  getStudentMaterialDetail,
  getStudentMaterialFile,
  getStudentMaterialsList,
  publishAdminMaterial,
  updateAdminMaterial,
} from './materials.service.js';

export async function handleListAdminMaterials(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listMaterialsQuerySchema.parse(request.query);
  const data = await getAdminMaterialsList(request.adminUser!.id, {
    gradeId: query.grade,
    kind: query.kind,
  });
  reply.status(200).send({ data });
}

export async function handleGetAdminMaterialDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const data = await getAdminMaterialDetail(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleCreateAdminMaterial(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = createMaterialBodySchema.parse(request.body);
  const data = await createAdminMaterial(request.adminUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleUpdateAdminMaterial(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const body = updateMaterialBodySchema.parse(request.body);
  const data = await updateAdminMaterial(request.adminUser!.id, id, body);
  reply.status(200).send({ data });
}

export async function handlePublishAdminMaterial(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const body = publishMaterialBodySchema.parse(request.body);
  const data = await publishAdminMaterial(request.adminUser!.id, id, body.is_published);
  reply.status(200).send({ data });
}

export async function handleDeleteAdminMaterial(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const data = await deleteAdminMaterial(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleGetAdminMaterialFile(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const data = await getAdminMaterialFile(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleListStudentMaterials(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listMaterialsQuerySchema.parse(request.query);
  const data = await getStudentMaterialsList({
    gradeId: query.grade,
    kind: query.kind,
  });
  reply.status(200).send({ data });
}

export async function handleGetStudentMaterialDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const data = await getStudentMaterialDetail(id);
  reply.status(200).send({ data });
}

export async function handleGetStudentMaterialFile(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = materialIdParamSchema.parse(request.params);
  const data = await getStudentMaterialFile(id);
  reply.status(200).send({ data });
}
