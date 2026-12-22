import { env } from '../../config/env.js';
import type { AdminUserContext } from '../../plugins/auth.js';
import { hashPassword, generateSessionToken, hashSessionToken, verifyPassword } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import {
  getPasswordHash,
  replacePasswordAndRevokeSessions,
  createTeacherSession,
  deleteExpiredTeacherSessions,
  deleteTeacherSession,
  findTeacherByIdentifier,
} from './adminAuth.repository.js';
import type { LoginBody } from '../auth/login.schema.js';

export interface LoginResult {
  token: string;
  expiresAt: Date;
  teacher: AdminUserContext;
}

export async function loginAdmin(
  input: LoginBody,
  meta: { ipAddress: string | null; userAgent: string | null },
): Promise<LoginResult> {
  const normalizedIdentifier = input.identifier.trim().toLowerCase();
  const teacher = await findTeacherByIdentifier(normalizedIdentifier);

  // Uniform error message regardless of whether account exists or password mismatches
  if (!teacher || !teacher.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'Tên đăng nhập, email hoặc mật khẩu không đúng.');
  }

  const passwordValid = await verifyPassword(teacher.passwordHash, input.password);
  if (!passwordValid) {
    throw new AppError(401, 'UNAUTHORIZED', 'Tên đăng nhập, email hoặc mật khẩu không đúng.');
  }

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  await deleteExpiredTeacherSessions();
  const issued = await createTeacherSession({
    id: tokenHash,
    teacherId: teacher.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    expiresAt,
  }, teacher.passwordHash);
  if (!issued) {
    throw new AppError(401, 'UNAUTHORIZED', 'Tên đăng nhập, email hoặc mật khẩu không đúng.');
  }

  return {
    token,
    expiresAt,
    teacher: {
      id: teacher.id,
      username: teacher.username,
      email: teacher.email,
      full_name: teacher.fullName,
      role: teacher.role,
      must_change_password: teacher.mustChangePassword,
    },
  };
}

export async function logoutAdmin(tokenHash: string): Promise<void> {
  await deleteTeacherSession(tokenHash);
}

export async function changePassword(id: string, current: string, next: string) {
  const oldHash = getPasswordHash(id);
  if (!oldHash || !(await verifyPassword(oldHash, current))) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Mật khẩu hiện tại không đúng.');
  }
  if (current === next) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
  }
  if (!replacePasswordAndRevokeSessions(id, oldHash, await hashPassword(next))) {
    throw new AppError(409, 'CONFLICT', 'Tài khoản đã thay đổi. Vui lòng đăng nhập lại.');
  }
}
