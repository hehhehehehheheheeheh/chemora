import type { FastifyReply, FastifyRequest } from 'fastify';
import { bookmarkParamsSchema, listBookmarksQuerySchema } from './studentBookmarks.schema.js';
import {
  listStudentBookmarks,
  removeStudentBookmark,
  saveStudentBookmark,
} from './studentBookmarks.service.js';

export async function handleListStudentBookmarks(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { kind } = listBookmarksQuerySchema.parse(request.query);
  const data = await listStudentBookmarks(request.studentUser!.id, kind);
  reply.status(200).send({ data });
}

export async function handleSaveStudentBookmark(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { kind, resourceId } = bookmarkParamsSchema.parse(request.params);
  const data = await saveStudentBookmark(request.studentUser!.id, kind, resourceId);
  reply.status(200).send({ data });
}

export async function handleRemoveStudentBookmark(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { kind, resourceId } = bookmarkParamsSchema.parse(request.params);
  const data = await removeStudentBookmark(request.studentUser!.id, kind, resourceId);
  reply.status(200).send({ data });
}
