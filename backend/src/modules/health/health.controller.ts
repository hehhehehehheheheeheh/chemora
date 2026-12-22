import type { FastifyReply, FastifyRequest } from 'fastify';
import { getHealthStatus, getPublicRegistrationStatus } from './health.service.js';

export async function handleGetRegistrationStatus(
  _request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  reply.status(200).send({ data: getPublicRegistrationStatus() });
}

export async function handleGetHealth(
  _request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = await getHealthStatus();
  const statusCode = data.status === 'ok' ? 200 : 503;
  reply.status(statusCode).send({ data });
}
