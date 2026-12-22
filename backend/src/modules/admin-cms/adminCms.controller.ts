import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  createChapterBodySchema,
  createLessonBodySchema,
  idParamSchema,
  listChaptersQuerySchema,
  listLessonQuizCandidatesQuerySchema,
  listLessonsQuerySchema,
  updateChapterBodySchema,
  updateLessonBodySchema,
} from './adminCms.schema.js';
import {
  createChapter,
  createLesson,
  deleteChapter,
  deleteLesson,
  getAdminOverview,
  getChaptersForAdmin,
  getLessonDetailForAdmin,
  getLessonQuizCandidatesForAdmin,
  getLessonsForAdmin,
  updateChapter,
  updateLesson,
} from './adminCms.service.js';

export async function handleGetAdminOverview(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = await getAdminOverview(request.adminUser!.id);
  reply.status(200).send({ data });
}

export async function handleListChapters(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listChaptersQuerySchema.parse(request.query);
  const data = await getChaptersForAdmin(request.adminUser!.id, query.grade);
  reply.status(200).send({ data });
}

export async function handleCreateChapter(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = createChapterBodySchema.parse(request.body);
  const data = await createChapter(request.adminUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleUpdateChapter(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = idParamSchema.parse(request.params);
  const body = updateChapterBodySchema.parse(request.body);
  const data = await updateChapter(request.adminUser!.id, id, body);
  reply.status(200).send({ data });
}

export async function handleDeleteChapter(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = idParamSchema.parse(request.params);
  const data = await deleteChapter(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleListLessons(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listLessonsQuerySchema.parse(request.query);
  const data = await getLessonsForAdmin(request.adminUser!.id, {
    gradeId: query.grade,
    chapterId: query.chapter_id || undefined,
    status: query.status,
    kind: query.kind,
  });
  reply.status(200).send({ data });
}

export async function handleListLessonQuizCandidates(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listLessonQuizCandidatesQuerySchema.parse(request.query);
  const data = await getLessonQuizCandidatesForAdmin(request.adminUser!.id, query.grade);
  reply.status(200).send({ data });
}

export async function handleGetLessonDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = idParamSchema.parse(request.params);
  const data = await getLessonDetailForAdmin(request.adminUser!.id, id);
  reply.status(200).send({ data });
}

export async function handleCreateLesson(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = createLessonBodySchema.parse(request.body);
  const data = await createLesson(request.adminUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleUpdateLesson(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = idParamSchema.parse(request.params);
  const body = updateLessonBodySchema.parse(request.body);
  const data = await updateLesson(request.adminUser!.id, id, body);
  reply.status(200).send({ data });
}

export async function handleDeleteLesson(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = idParamSchema.parse(request.params);
  const data = await deleteLesson(request.adminUser!.id, id);
  reply.status(200).send({ data });
}
