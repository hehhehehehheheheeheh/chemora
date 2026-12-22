import { env } from '../../config/env.js';
import type { StudentUserContext } from '../../plugins/studentAuth.js';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { isStudentRegistrationAllowed } from '../health/health.repository.js';
import type { LoginBody } from '../auth/login.schema.js';
import {
  createStudentAtomic,
  createStudentSession,
  deleteExpiredStudentSessions,
  deleteStudentSession,
  ensureBaseGradesExist,
  findStudentByIdentifier,
  updateStudentProfileRecord,
} from './studentAuth.repository.js';
import type { StudentProfileUpdateBody, StudentRegisterBody } from './studentAuth.schema.js';

export interface StudentAuthResult {
  token: string;
  expiresAt: Date;
  student: StudentUserContext;
}

export async function registerStudent(
  input: StudentRegisterBody,
  meta: { ipAddress: string | null; userAgent: string | null },
): Promise<StudentAuthResult> {
  if (!isStudentRegistrationAllowed()) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Hệ thống hiện tạm đóng đăng ký học sinh mới. Vui lòng liên hệ quản trị viên.',
    );
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedUsername = input.username;

  if (input.grade_id) {
    await ensureBaseGradesExist();
  }

  const passwordHash = await hashPassword(input.password);
  const created = createStudentAtomic({
    username: normalizedUsername,
    email: normalizedEmail,
    passwordHash,
    fullName: input.full_name.trim(),
    gradeId: input.grade_id ?? 10,
    learningGoal: input.learning_goal?.trim() || null,
  });

  if (created.status === 'registration_closed') {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Hệ thống hiện tạm đóng đăng ký học sinh mới. Vui lòng liên hệ quản trị viên.',
    );
  }

  if (created.status === 'conflict') {
    throw new AppError(409, 'CONFLICT', 'Tên đăng nhập hoặc email đã được sử dụng.');
  }

  const student = created.student;

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + env.STUDENT_SESSION_TTL_HOURS * 60 * 60 * 1000);

  await deleteExpiredStudentSessions();
  await createStudentSession({
    id: tokenHash,
    studentId: student.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    expiresAt,
  });

  return {
    token,
    expiresAt,
    student: {
      id: student.id,
      username: student.username,
      email: student.email,
      full_name: student.fullName,
      grade_id: student.gradeId,
      learning_goal: student.learningGoal,
    },
  };
}

export async function loginStudent(
  input: LoginBody,
  meta: { ipAddress: string | null; userAgent: string | null },
): Promise<StudentAuthResult> {
  const normalizedIdentifier = input.identifier.trim().toLowerCase();
  const student = await findStudentByIdentifier(normalizedIdentifier);

  if (!student || !student.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'Tên đăng nhập, email hoặc mật khẩu không đúng.');
  }

  const valid = await verifyPassword(student.passwordHash, input.password);
  if (!valid) {
    throw new AppError(401, 'UNAUTHORIZED', 'Tên đăng nhập, email hoặc mật khẩu không đúng.');
  }

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + env.STUDENT_SESSION_TTL_HOURS * 60 * 60 * 1000);

  await deleteExpiredStudentSessions();
  await createStudentSession({
    id: tokenHash,
    studentId: student.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    expiresAt,
  });

  return {
    token,
    expiresAt,
    student: {
      id: student.id,
      username: student.username,
      email: student.email,
      full_name: student.fullName,
      grade_id: student.gradeId,
      learning_goal: student.learningGoal,
    },
  };
}

export async function logoutStudent(tokenHash: string): Promise<void> {
  await deleteStudentSession(tokenHash);
}

export async function updateStudentProfile(
  studentId: string,
  input: StudentProfileUpdateBody,
): Promise<StudentUserContext> {
  if (input.grade_id) {
    await ensureBaseGradesExist();
  }

  const updated = await updateStudentProfileRecord(studentId, {
    ...(input.full_name !== undefined ? { fullName: input.full_name.trim() } : {}),
    ...(input.grade_id !== undefined ? { gradeId: input.grade_id } : {}),
    ...(input.learning_goal !== undefined
      ? { learningGoal: input.learning_goal ? input.learning_goal.trim() : null }
      : {}),
  });

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản học sinh.');
  }

  return {
    id: updated.id,
    username: updated.username,
    email: updated.email,
    full_name: updated.fullName,
    grade_id: updated.gradeId,
    learning_goal: updated.learningGoal,
  };
}
