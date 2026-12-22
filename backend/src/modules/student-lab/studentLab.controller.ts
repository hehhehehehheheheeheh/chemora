import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  createLabResultBodySchema,
  deleteLabResultParamsSchema,
  listLabResultsQuerySchema,
} from './studentLab.schema.js';
import {
  createStudentLabResult,
  deleteStudentLabResult,
  listStudentLabResults,
} from './studentLab.service.js';

export async function handleListStudentLabResults(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { simulation_id } = listLabResultsQuerySchema.parse(request.query);
  const data = await listStudentLabResults(request.studentUser!.id, simulation_id);
  reply.status(200).send({ data });
}

export async function handleCreateStudentLabResult(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = createLabResultBodySchema.parse(request.body);
  const data = await createStudentLabResult(request.studentUser!.id, body);
  reply.status(201).send({ data });
}

export async function handleDeleteStudentLabResult(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = deleteLabResultParamsSchema.parse(request.params);
  const data = await deleteStudentLabResult(request.studentUser!.id, id);
  reply.status(200).send({ data });
}
