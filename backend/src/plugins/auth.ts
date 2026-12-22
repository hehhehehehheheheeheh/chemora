import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env.js';
import type { StaffRole } from '../db/schema.js';
import { findActiveSessionWithTeacher } from '../modules/admin-auth/adminAuth.repository.js';
import { hashSessionToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export interface AdminUserContext {
  id: string;
  username: string | null;
  email: string;
  full_name: string;
  role: StaffRole;
  must_change_password: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    adminUser?: AdminUserContext;
    sessionTokenHash?: string;
  }
}

export function setAdminSessionCookie(reply: FastifyReply, token: string, expiresAt: Date): void {
  reply.setCookie(env.SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    expires: expiresAt,
  });
}

export function clearSessionCookie(reply: FastifyReply): void {
  reply.clearCookie(env.SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  });
}

export async function authenticateAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const rawToken = request.cookies[env.SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== 'string' || rawToken.length < 32) {
    throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
  }

  const tokenHash = hashSessionToken(rawToken);
  const sessionRow = await findActiveSessionWithTeacher(tokenHash);

  if (!sessionRow) {
    clearSessionCookie(reply);
    throw new AppError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.');
  }

  request.sessionTokenHash = tokenHash;
  request.adminUser = {
    id: sessionRow.teacherId,
    username: sessionRow.username,
    email: sessionRow.email,
    full_name: sessionRow.fullName,
    role: sessionRow.role,
    must_change_password: sessionRow.mustChangePassword,
  };
}

export function requireRoles(
  allowedRoles: StaffRole[],
  options: { allowTemporary?: boolean } = {},
) {
  const allowed = new Set<StaffRole>(allowedRoles);

  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    if (!request.adminUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục.');
    }
    if (request.adminUser.must_change_password && !options.allowTemporary) {
      throw new AppError(403, 'FORBIDDEN', 'Vui lòng đổi mật khẩu tạm thời trước khi tiếp tục.');
    }
    if (!allowed.has(request.adminUser.role)) {
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
    }
  };
}
