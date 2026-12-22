import type { AdminUserContext } from '../../plugins/auth.js';
import type { StudentUserContext } from '../../plugins/studentAuth.js';
import { AppError } from '../../utils/errors.js';
import { loginAdmin } from '../admin-auth/adminAuth.service.js';
import { loginStudent } from '../student-auth/studentAuth.service.js';
import type { LoginBody } from './login.schema.js';

export type UnifiedLoginResult =
  | {
      accountType: 'admin';
      token: string;
      expiresAt: Date;
      teacher: AdminUserContext;
    }
  | {
      accountType: 'student';
      token: string;
      expiresAt: Date;
      student: StudentUserContext;
    };

export async function loginUnified(
  input: LoginBody,
  meta: { ipAddress: string | null; userAgent: string | null },
): Promise<UnifiedLoginResult> {
  try {
    const adminResult = await loginAdmin(input, meta);
    return {
      accountType: 'admin',
      token: adminResult.token,
      expiresAt: adminResult.expiresAt,
      teacher: adminResult.teacher,
    };
  } catch (err) {
    if (!(err instanceof AppError && err.statusCode === 401 && err.code === 'UNAUTHORIZED')) {
      throw err;
    }
  }

  const studentResult = await loginStudent(input, meta);
  return {
    accountType: 'student',
    token: studentResult.token,
    expiresAt: studentResult.expiresAt,
    student: studentResult.student,
  };
}
