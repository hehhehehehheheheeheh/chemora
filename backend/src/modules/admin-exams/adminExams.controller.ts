import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  adminExamIdParamsSchema,
  listAdminExamsQuerySchema,
  publishAdminExamBodySchema,
  upsertAdminExamBodySchema,
} from './adminExams.schema.js';
import {
  createExamForAdmin,
  duplicateExamForAdmin,
  getExamDetailForAdmin,
  getExamResultsForAdmin,
  getExamsForAdmin,
  publishExamForAdmin,
  updateExamForAdmin,
} from './adminExams.service.js';

export async function handleListAdminExams(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listAdminExamsQuerySchema.parse(request.query);
  const data = getExamsForAdmin(request.adminUser!.id, {
    gradeId: query.grade,
    category: query.category,
    status: query.status,
  });
  reply.status(200).send({ data });
}

export async function handleGetAdminExamDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = adminExamIdParamsSchema.parse(request.params);
  const data = getExamDetailForAdmin(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleCreateAdminExam(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = upsertAdminExamBodySchema.parse(request.body);
  const data = createExamForAdmin(request.adminUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleUpdateAdminExam(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = adminExamIdParamsSchema.parse(request.params);
  const body = upsertAdminExamBodySchema.parse(request.body);
  const data = updateExamForAdmin(request.adminUser!.id, id, body);
  reply.status(200).send({ data });
}

export async function handleDuplicateAdminExam(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = adminExamIdParamsSchema.parse(request.params);
  const data = duplicateExamForAdmin(request.adminUser!.id, id);
  reply.status(201).send({ data });
}

export async function handlePublishAdminExam(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = adminExamIdParamsSchema.parse(request.params);
  const body = publishAdminExamBodySchema.parse(request.body);
  const data = publishExamForAdmin(request.adminUser!.id, id, body.is_published);
  reply.status(200).send({ data });
}

export async function handleGetAdminExamResults(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = adminExamIdParamsSchema.parse(request.params);
  const data = await getExamResultsForAdmin(request.adminUser!.id, id);
  reply.status(200).send({ data });
}
