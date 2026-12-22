import type { FastifyReply, FastifyRequest } from 'fastify';
import { studentInsightsQuerySchema } from './studentInsights.schema.js';
import { getStudentInsights } from './studentInsights.service.js';

export async function handleGetStudentInsights(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = studentInsightsQuerySchema.parse(request.query);
  const data = await getStudentInsights(request.studentUser!.id, query);
  reply.status(200).send({ data });
}
