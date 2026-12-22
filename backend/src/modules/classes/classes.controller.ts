import type { FastifyReply, FastifyRequest } from 'fastify';
import {
  assignmentFeedbackParamSchema,
  classAssignmentParamSchema,
  classIdParamSchema,
  classMemberParamSchema,
  createAssignmentBodySchema,
  createClassBodySchema,
  joinClassBodySchema,
  listAdminClassesQuerySchema,
  updateClassBodySchema,
  updateFeedbackBodySchema,
} from './classes.schema.js';
import {
  createAdminClass,
  createAdminClassAssignment,
  deleteAdminClassAssignment,
  getAdminAssignmentReport,
  getAdminClassDetail,
  getStudentClassDetail,
  joinClassForStudent,
  listAdminClasses,
  listStudentClasses,
  removeAdminClassMember,
  startAssignmentAttemptForStudent,
  updateAdminAssignmentFeedback,
  updateAdminClass,
} from './classes.service.js';

// ---------- Admin Handlers ----------

export async function handleListAdminClasses(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const query = listAdminClassesQuerySchema.parse(request.query);
  const data = listAdminClasses(request.adminUser!.id, query.archived);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleCreateAdminClass(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = createClassBodySchema.parse(request.body);
  const data = createAdminClass(request.adminUser!.id, body);
  reply.header('Cache-Control', 'no-store').status(201).send({ data });
}

export async function handleGetAdminClassDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = classIdParamSchema.parse(request.params);
  const data = await getAdminClassDetail(request.adminUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleUpdateAdminClass(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = classIdParamSchema.parse(request.params);
  const body = updateClassBodySchema.parse(request.body);
  const data = updateAdminClass(request.adminUser!.id, id, body);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleRemoveAdminClassMember(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id, studentId } = classMemberParamSchema.parse(request.params);
  const data = removeAdminClassMember(request.adminUser!.id, id, studentId);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleCreateAdminClassAssignment(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = classIdParamSchema.parse(request.params);
  const body = createAssignmentBodySchema.parse(request.body);
  const data = createAdminClassAssignment(request.adminUser!.id, id, body);
  reply.header('Cache-Control', 'no-store').status(201).send({ data });
}

export async function handleDeleteAdminClassAssignment(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id, assignmentId } = classAssignmentParamSchema.parse(request.params);
  const data = deleteAdminClassAssignment(request.adminUser!.id, id, assignmentId);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleGetAdminAssignmentReport(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id, assignmentId } = classAssignmentParamSchema.parse(request.params);
  const data = await getAdminAssignmentReport(request.adminUser!.id, id, assignmentId);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleUpdateAdminAssignmentFeedback(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id, assignmentId, studentId } = assignmentFeedbackParamSchema.parse(request.params);
  const body = updateFeedbackBodySchema.parse(request.body);
  const data = updateAdminAssignmentFeedback(
    request.adminUser!.id,
    id,
    assignmentId,
    studentId,
    body,
  );
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

// ---------- Student Handlers ----------

export async function handleListStudentClasses(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const data = await listStudentClasses(request.studentUser!.id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleJoinStudentClass(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { join_code } = joinClassBodySchema.parse(request.body);
  const result = joinClassForStudent(request.studentUser!.id, join_code);
  reply.header('Cache-Control', 'no-store').status(result.statusCode).send({ data: result.data });
}

export async function handleGetStudentClassDetail(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id } = classIdParamSchema.parse(request.params);
  const data = await getStudentClassDetail(request.studentUser!.id, id);
  reply.header('Cache-Control', 'no-store').status(200).send({ data });
}

export async function handleStartStudentAssignmentAttempt(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const { id, assignmentId } = classAssignmentParamSchema.parse(request.params);
  const result = await startAssignmentAttemptForStudent(request.studentUser!, id, assignmentId);
  reply.header('Cache-Control', 'no-store').status(result.statusCode).send({ data: result.data });
}
