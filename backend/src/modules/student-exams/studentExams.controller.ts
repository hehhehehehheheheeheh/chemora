import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  attemptIdParamsSchema,
  examIdParamsSchema,
  listExamsQuerySchema,
  saveDraftBodySchema,
  submitAttemptBodySchema,
} from './studentExams.schema.js';
import {
  getActiveAttemptForStudent,
  getExamAttemptResultForStudent,
  getExamsForStudent,
  getStudentAttemptHistory,
  saveExamAttemptDraftForStudent,
  startExamAttemptForStudent,
  submitExamAttemptForStudent,
} from './studentExams.service.js';

export async function handleListStudentExams(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listExamsQuerySchema.parse(request.query);
  const data = await getExamsForStudent(request.studentUser!.id, {
    gradeId: query.grade,
    category: query.category,
  });
  reply.status(200).send({ data });
}

export async function handleListStudentAttempts(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = await getStudentAttemptHistory(request.studentUser!.id);
  reply.status(200).send({ data });
}

export async function handleStartExamAttempt(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { examId } = examIdParamsSchema.parse(request.params);
  const result = await startExamAttemptForStudent(request.studentUser!, examId);
  reply.status(result.reused ? 200 : 201).send({ data: result.data });
}

export async function handleGetActiveAttempt(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { attemptId } = attemptIdParamsSchema.parse(request.params);
  const data = await getActiveAttemptForStudent(request.studentUser!.id, attemptId);
  reply.status(200).send({ data });
}

export async function handleSaveExamAttemptDraft(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { attemptId } = attemptIdParamsSchema.parse(request.params);
  const body = saveDraftBodySchema.parse(request.body);
  const data = await saveExamAttemptDraftForStudent(request.studentUser!.id, attemptId, body);
  reply.status(200).send({ data });
}

export async function handleSubmitExamAttempt(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { attemptId } = attemptIdParamsSchema.parse(request.params);
  const body = submitAttemptBodySchema.parse(request.body);
  const data = await submitExamAttemptForStudent(request.studentUser!.id, attemptId, body);
  reply.status(200).send({ data });
}

export async function handleGetAttemptResult(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { attemptId } = attemptIdParamsSchema.parse(request.params);
  const data = await getExamAttemptResultForStudent(request.studentUser!.id, attemptId);
  reply.status(200).send({ data });
}
