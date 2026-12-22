import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  gradeChaptersQuerySchema,
  gradeIdParamsSchema,
  lessonIdParamsSchema,
  lessonSlugParamsSchema,
  updateLessonProgressBodySchema,
} from './studentLearning.schema.js';
import {
  getGradeChaptersForStudent,
  getLessonDetailForStudent,
  getStudentDashboard,
  setStudentLessonProgress,
} from './studentLearning.service.js';

export async function handleGetStudentDashboard(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = await getStudentDashboard(request.studentUser!);
  reply.status(200).send({ data });
}

export async function handleGetGradeChapters(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { gradeId } = gradeIdParamsSchema.parse(request.params);
  const { kind } = gradeChaptersQuerySchema.parse(request.query);
  const data = await getGradeChaptersForStudent(request.studentUser!.id, gradeId, kind);
  reply.status(200).send({ data });
}

export async function handleGetLessonDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { slug } = lessonSlugParamsSchema.parse(request.params);
  const data = await getLessonDetailForStudent(request.studentUser!.id, slug);
  reply.status(200).send({ data });
}

export async function handleUpdateLessonProgress(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { lessonId } = lessonIdParamsSchema.parse(request.params);
  const { status } = updateLessonProgressBodySchema.parse(request.body);
  const data = await setStudentLessonProgress(request.studentUser!.id, lessonId, status);
  reply.status(200).send({ data });
}
