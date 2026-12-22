import type { FastifyReply, FastifyRequest } from 'fastify';
import { queryStudentTutorBodySchema } from './studentTutor.schema.js';
import { queryStudentTutor } from './studentTutor.service.js';

export async function handleQueryStudentTutor(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = queryStudentTutorBodySchema.parse(request.body);
  const data = await queryStudentTutor(request.studentUser!.id, body);
  reply.status(200).send({ data });
}
