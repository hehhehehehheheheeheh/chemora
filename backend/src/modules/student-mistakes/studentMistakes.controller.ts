import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  listMistakesQuerySchema,
  questionIdParamsSchema,
  retryMistakeBodySchema,
  updateMistakeBodySchema,
} from './studentMistakes.schema.js';
import {
  getMistakeSolutionForStudent,
  getStudentMistakes,
  retryMistakeForStudent,
  updateMistakeStatusForStudent,
} from './studentMistakes.service.js';

export async function handleListStudentMistakes(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listMistakesQuerySchema.parse(request.query);
  const data = await getStudentMistakes(request.studentUser!.id, query);
  reply.status(200).send({ data });
}

export async function handleGetMistakeSolution(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { questionId } = questionIdParamsSchema.parse(request.params);
  const data = await getMistakeSolutionForStudent(request.studentUser!.id, questionId);
  reply.status(200).send({ data });
}

export async function handleUpdateMistakeStatus(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { questionId } = questionIdParamsSchema.parse(request.params);
  const body = updateMistakeBodySchema.parse(request.body);
  const data = await updateMistakeStatusForStudent(
    request.studentUser!.id,
    questionId,
    body.is_resolved,
  );
  reply.status(200).send({ data });
}

export async function handleRetryMistake(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { questionId } = questionIdParamsSchema.parse(request.params);
  const body = retryMistakeBodySchema.parse(request.body);
  const data = await retryMistakeForStudent(request.studentUser!.id, questionId, body.value);
  reply.status(200).send({ data });
}
