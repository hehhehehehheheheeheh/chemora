import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  importQuestionBankBodySchema,
  listQuestionBankQuerySchema,
  questionBankIdParamsSchema,
  sampleQuestionBankBodySchema,
  upsertQuestionBankItemBodySchema,
} from './questionBank.schema.js';
import {
  createQuestionBankItemForAdmin,
  deleteQuestionBankItemForAdmin,
  importQuestionBankForAdmin,
  listQuestionBankForAdmin,
  sampleQuestionBankForAdmin,
  updateQuestionBankItemForAdmin,
} from './questionBank.service.js';

export async function handleListQuestionBank(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listQuestionBankQuerySchema.parse(request.query);
  const data = listQuestionBankForAdmin(request.adminUser!.id, query);
  reply.status(200).send({ data });
}

export async function handleCreateQuestionBankItem(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = upsertQuestionBankItemBodySchema.parse(request.body);
  const data = createQuestionBankItemForAdmin(request.adminUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleUpdateQuestionBankItem(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = questionBankIdParamsSchema.parse(request.params);
  const body = upsertQuestionBankItemBodySchema.parse(request.body);
  const data = updateQuestionBankItemForAdmin(request.adminUser!.id, id, body);
  reply.status(200).send({ data });
}

export async function handleDeleteQuestionBankItem(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = questionBankIdParamsSchema.parse(request.params);
  const data = deleteQuestionBankItemForAdmin(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleImportQuestionBank(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = importQuestionBankBodySchema.parse(request.body);
  const data = importQuestionBankForAdmin(request.adminUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleSampleQuestionBank(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = sampleQuestionBankBodySchema.parse(request.body);
  const data = sampleQuestionBankForAdmin(request.adminUser!.id, body);
  reply.status(200).send({ data });
}
