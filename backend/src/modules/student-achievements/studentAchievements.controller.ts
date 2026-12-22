import type { FastifyReply, FastifyRequest } from 'fastify';
import { getStudentAchievements } from './studentAchievements.service.js';

export async function handleGetStudentAchievements(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = await getStudentAchievements(request.studentUser!.id);
  reply.status(200).send({ data });
}
