import type { FastifyReply, FastifyRequest } from 'fastify';
import { presignMediaBodySchema } from './adminMedia.schema.js';
import { generateMediaPresignUrl } from './adminMedia.service.js';

export async function handlePresignMedia(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = presignMediaBodySchema.parse(request.body);
  const data = await generateMediaPresignUrl(body);
  reply.status(200).send({ data });
}
