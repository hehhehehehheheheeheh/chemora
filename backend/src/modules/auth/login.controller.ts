import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../../config/env.js';
import { clearSessionCookie, setAdminSessionCookie } from '../../plugins/auth.js';
import { clearStudentSessionCookie, setStudentSessionCookie } from '../../plugins/studentAuth.js';
import { loginBodySchema } from './login.schema.js';
import { loginUnified } from './login.service.js';

export async function handleUnifiedLogin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const body = loginBodySchema.parse(request.body);
  const userAgentHeader = request.headers['user-agent'];

  const result = await loginUnified(body, {
    ipAddress: request.ip ?? null,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : null,
  });

  if (result.accountType === 'admin') {
    setAdminSessionCookie(reply, result.token, result.expiresAt);
    if (request.cookies[env.STUDENT_SESSION_COOKIE_NAME]) {
      clearStudentSessionCookie(reply);
    }
    reply.status(200).send({
      data: {
        account_type: 'admin',
        teacher: result.teacher,
        expires_at: result.expiresAt.toISOString(),
      },
    });
    return;
  }

  setStudentSessionCookie(reply, result.token, result.expiresAt);
  if (request.cookies[env.SESSION_COOKIE_NAME]) {
    clearSessionCookie(reply);
  }
  reply.status(200).send({
    data: {
      account_type: 'student',
      student: result.student,
      expires_at: result.expiresAt.toISOString(),
    },
  });
}
