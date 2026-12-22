import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../../config/env.js';
import { clearSessionCookie } from '../../plugins/auth.js';
import { clearStudentSessionCookie, setStudentSessionCookie } from '../../plugins/studentAuth.js';
import { studentProfileUpdateSchema, studentRegisterBodySchema } from './studentAuth.schema.js';
import { logoutStudent, registerStudent, updateStudentProfile } from './studentAuth.service.js';

export async function handleStudentRegister(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = studentRegisterBodySchema.parse(request.body);
  const userAgentHeader = request.headers['user-agent'];

  const result = await registerStudent(body, {
    ipAddress: request.ip ?? null,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : null,
  });

  setStudentSessionCookie(reply, result.token, result.expiresAt);
  if (request.cookies[env.SESSION_COOKIE_NAME]) {
    clearSessionCookie(reply);
  }
  reply.status(201).send({
    data: {
      student: result.student,
      expires_at: result.expiresAt.toISOString(),
    },
  });
}

export async function handleStudentLogout(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (request.studentSessionTokenHash) {
    await logoutStudent(request.studentSessionTokenHash);
  }
  clearStudentSessionCookie(reply);
  reply.status(200).send({
    data: {
      logged_out: true,
    },
  });
}

export async function handleStudentMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  reply.status(200).send({
    data: {
      student: request.studentUser,
    },
  });
}

export async function handleStudentProfileUpdate(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = studentProfileUpdateSchema.parse(request.body);
  const student = await updateStudentProfile(request.studentUser!.id, body);
  reply.status(200).send({
    data: {
      student,
    },
  });
}
