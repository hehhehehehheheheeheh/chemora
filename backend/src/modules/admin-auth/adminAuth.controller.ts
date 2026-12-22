import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../../config/env.js';
import { clearSessionCookie, setAdminSessionCookie } from '../../plugins/auth.js';
import { clearStudentSessionCookie } from '../../plugins/studentAuth.js';
import { loginBodySchema } from '../auth/login.schema.js';
import { changePasswordSchema } from './adminAuth.schema.js';
import { changePassword, loginAdmin, logoutAdmin } from './adminAuth.service.js';

export async function handleLogin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const body = loginBodySchema.parse(request.body);
  const userAgentHeader = request.headers['user-agent'];

  const result = await loginAdmin(body, {
    ipAddress: request.ip ?? null,
    userAgent: typeof userAgentHeader === 'string' ? userAgentHeader : null,
  });

  setAdminSessionCookie(reply, result.token, result.expiresAt);
  if (request.cookies[env.STUDENT_SESSION_COOKIE_NAME]) {
    clearStudentSessionCookie(reply);
  }

  reply.status(200).send({
    data: {
      teacher: result.teacher,
      expires_at: result.expiresAt.toISOString(),
    },
  });
}

export async function handleLogout(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (request.sessionTokenHash) {
    await logoutAdmin(request.sessionTokenHash);
  }
  clearSessionCookie(reply);
  reply.status(200).send({
    data: {
      logged_out: true,
    },
  });
}

export async function handleMe(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  reply.status(200).send({
    data: {
      teacher: request.adminUser,
    },
  });
}

export async function handleChangePassword(request: FastifyRequest, reply: FastifyReply) {
  const body = changePasswordSchema.parse(request.body);
  await changePassword(request.adminUser!.id, body.current_password, body.new_password);
  clearSessionCookie(reply);
  reply.send({ data: { logged_out: true } });
}
