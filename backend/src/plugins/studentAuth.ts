import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import { findActiveStudentSession } from '../modules/student-auth/studentAuth.repository.js';
import { hashSessionToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export interface StudentUserContext {
  id: string;
  username: string | null;
  email: string;
  full_name: string;
  grade_id: number | null;
  learning_goal: string | null;
}

declare module 'fastify' {
  interface FastifyRequest {
    studentUser?: StudentUserContext;
    studentSessionTokenHash?: string;
  }
}

export function setStudentSessionCookie(
  reply: FastifyReply,
  token: string,
  expiresAt: Date,
): void {
  reply.setCookie(env.STUDENT_SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    expires: expiresAt,
  });
}

export function clearStudentSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(env.STUDENT_SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

export async function authenticateStudent(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const rawToken = request.cookies[env.STUDENT_SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 32) {
    throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập tài khoản học sinh để tiếp tục.');
  }

  const tokenHash = hashSessionToken(rawToken);
  const sessionRow = await findActiveStudentSession(tokenHash);

  if (!sessionRow) {
    clearStudentSessionCookie(reply);
    throw new AppError(401, 'UNAUTHORIZED', 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.');
  }

  request.studentSessionTokenHash = tokenHash;
  request.studentUser = {
    id: sessionRow.studentId,
    username: sessionRow.username,
    email: sessionRow.email,
    full_name: sessionRow.fullName,
    grade_id: sessionRow.gradeId,
    learning_goal: sessionRow.learningGoal,
  };
}
