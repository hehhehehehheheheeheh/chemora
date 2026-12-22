import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  createRoomBodySchema,
  joinRoomBodySchema,
  roomIdParamSchema,
  submitRoomAnswerBodySchema,
} from './gameRooms.schema.js';
import {
  advanceHostRoom,
  createHostRoom,
  finishHostRoom,
  getHostRoomSources,
  getHostRoomState,
  getStudentRoomState,
  joinRoomForStudent,
  listHostRooms,
  listStudentJoinedRooms,
  startHostRoom,
  submitAnswerForStudent,
} from './gameRooms.service.js';

// ---------- Host Admin Handlers ----------

export async function handleListHostRoomSources(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = getHostRoomSources(request.adminUser!.id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleListHostRooms(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = listHostRooms(request.adminUser!.id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleCreateHostRoom(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = createRoomBodySchema.parse(request.body);
  const data = createHostRoom(request.adminUser!.id, body);
  reply.header('Cache-Control', 'no-store').status(201).send({ data });
}

export async function handleGetHostRoomState(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = roomIdParamSchema.parse(request.params);
  const data = getHostRoomState(request.adminUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleStartHostRoom(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = roomIdParamSchema.parse(request.params);
  const data = startHostRoom(request.adminUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleNextHostRoomQuestion(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = roomIdParamSchema.parse(request.params);
  const data = advanceHostRoom(request.adminUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleFinishHostRoom(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = roomIdParamSchema.parse(request.params);
  const data = finishHostRoom(request.adminUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

// ---------- Student Handlers ----------

export async function handleListStudentRooms(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = listStudentJoinedRooms(request.studentUser!.id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleJoinStudentRoom(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { join_code } = joinRoomBodySchema.parse(request.body);
  const data = joinRoomForStudent(request.studentUser!, join_code);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleGetStudentRoomState(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = roomIdParamSchema.parse(request.params);
  const data = getStudentRoomState(request.studentUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleSubmitStudentRoomAnswer(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = roomIdParamSchema.parse(request.params);
  const body = submitRoomAnswerBodySchema.parse(request.body);
  const data = submitAnswerForStudent(request.studentUser!.id, id, body);
  reply.header('Cache-Control', 'no-store').status(201).send({ data });
}
