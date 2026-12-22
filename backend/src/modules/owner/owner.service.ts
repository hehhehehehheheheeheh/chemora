import { hashPassword } from '../../utils/crypto.js';
import { AppError } from '../../utils/errors.js';
import { getHealthStatus } from '../health/health.service.js';
import {
  assignLegacyContentAtomic,
  type AuditActor,
  createAdminAccountAtomic,
  getOwnerOverviewCounts,
  getOwnerSettingsRecord,
  listAdminAccounts,
  listAuditLogs,
  listStudentAccounts,
  listUnassignedLegacyContent,
  setAdminAccountStatusAtomic,
  setStudentAccountStatusAtomic,
  updateOwnerSettingsAtomic,
} from './owner.repository.js';
import type {
  AssignLegacyContentBody,
  CreateAdminBody,
  OwnerSettingsPatchBody,
} from './owner.schema.js';

const PAGE_SIZE = 20;

export async function getOwnerOverview() {
  const [counts, health] = await Promise.all([
    Promise.resolve(getOwnerOverviewCounts()),
    getHealthStatus(),
  ]);
  const settings = getOwnerSettingsRecord();

  return {
    stats: counts,
    settings,
    health: {
      status: health.status,
      database_engine: health.database_engine,
      schema_ready: health.schema_ready,
      journal_mode: health.journal_mode,
      uptime_seconds: health.uptime_seconds,
    },
  };
}

export function listAdminsForOwner(page: number) {
  const rows = listAdminAccounts(page, PAGE_SIZE);
  return {
    users: rows.slice(0, PAGE_SIZE).map((u) => ({
      ...u,
      created_at: u.created_at.toISOString(),
    })),
    has_more: rows.length > PAGE_SIZE,
  };
}

export async function createAdminForOwner(input: CreateAdminBody, actor: AuditActor) {
  const passwordHash = await hashPassword(input.password);
  const created = createAdminAccountAtomic(
    {
      full_name: input.full_name,
      username: input.username,
      email: input.email,
      is_active: input.is_active,
    },
    passwordHash,
    actor,
  );

  if (!created) {
    throw new AppError(409, 'CONFLICT', 'Tên đăng nhập hoặc email đã được sử dụng.');
  }

  return {
    ...created,
    created_at: created.created_at.toISOString(),
  };
}

export function updateAdminStatusForOwner(id: string, isActive: boolean, actor: AuditActor) {
  const updated = setAdminAccountStatusAtomic(id, isActive, actor);
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản Admin trong phạm vi quản lý.');
  }
  return {
    ...updated,
    created_at: updated.created_at.toISOString(),
  };
}

export function listStudentsForOwner(page: number) {
  const rows = listStudentAccounts(page, PAGE_SIZE);
  return {
    students: rows.slice(0, PAGE_SIZE).map((s) => ({
      ...s,
      created_at: s.created_at.toISOString(),
    })),
    has_more: rows.length > PAGE_SIZE,
  };
}

export function updateStudentStatusForOwner(id: string, isActive: boolean, actor: AuditActor) {
  const updated = setStudentAccountStatusAtomic(id, isActive, actor);
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản học sinh.');
  }
  return {
    ...updated,
    created_at: updated.created_at.toISOString(),
  };
}

export function getLegacyAssignmentsForOwner() {
  return listUnassignedLegacyContent();
}

export function assignLegacyContentForOwner(input: AssignLegacyContentBody, actor: AuditActor) {
  const result = assignLegacyContentAtomic(input.kind, input.id, input.instructor_id, actor);
  if (result.status === 'invalid_instructor') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Giáo viên được chọn không tồn tại hoặc đang bị khóa.',
    );
  }
  if (result.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy nội dung cần phân công.');
  }
  if (result.status === 'already_assigned') {
    throw new AppError(409, 'CONFLICT', 'Nội dung này đã được phân công cho giáo viên trước đó.');
  }
  return {
    assigned: true,
    kind: result.kind,
    id: result.id,
    instructor_id: result.instructor_id,
    assigned_lessons: result.assigned_lessons,
  };
}

export function getSettingsForOwner() {
  return getOwnerSettingsRecord();
}

export function patchSettingsForOwner(input: OwnerSettingsPatchBody, actor: AuditActor) {
  return updateOwnerSettingsAtomic(input.allow_student_registration, actor);
}

export function listAuditLogsForOwner(page: number) {
  const rows = listAuditLogs(page, PAGE_SIZE);
  return {
    logs: rows.slice(0, PAGE_SIZE).map((row) => ({
      ...row,
      created_at: row.created_at.toISOString(),
    })),
    has_more: rows.length > PAGE_SIZE,
  };
}
