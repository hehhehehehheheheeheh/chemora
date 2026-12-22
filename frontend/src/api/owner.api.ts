import { apiRequest } from './httpClient';

export interface OwnerOverviewData {
  stats: {
    active_admins: number;
    locked_admins: number;
    pending_review_admins: number;
    active_students: number;
    locked_students: number;
    unassigned_chapters: number;
    unassigned_exams: number;
  };
  settings: {
    allow_student_registration: boolean;
  };
  health: {
    status: 'ok' | 'degraded';
    database_engine: 'sqlite';
    schema_ready: boolean;
    journal_mode: string | null;
    uptime_seconds: number;
  };
}

export interface ManagedAdminUser {
  id: string;
  username: string | null;
  email: string;
  full_name: string;
  role: 'admin';
  is_active: boolean;
  pending_review: boolean;
  created_at: string;
}

export interface ManagedStudentUser {
  id: string;
  username: string | null;
  email: string;
  full_name: string;
  grade_id: number | null;
  is_active: boolean;
  created_at: string;
}

export interface LegacyAssignmentsData {
  chapters: Array<{
    id: string;
    grade_id: number;
    order_index: number;
    title: string;
    is_published: boolean;
    unassigned_lesson_count: number;
  }>;
  exams: Array<{
    id: string;
    grade_id: number;
    category: string;
    title: string;
    is_published: boolean;
  }>;
  active_admins: Array<{
    id: string;
    username: string | null;
    full_name: string;
  }>;
}

export interface SystemAuditLogItem {
  id: string;
  actor_id: string | null;
  actor_username: string | null;
  action: string;
  target_kind: string;
  target_id: string | null;
  summary: string;
  created_at: string;
}

export function fetchOwnerOverview() {
  return apiRequest<OwnerOverviewData>('/owner/overview', { method: 'GET', authScope: 'admin' });
}

export function fetchOwnerAdmins(page: number) {
  return apiRequest<{ users: ManagedAdminUser[]; has_more: boolean }>(
    `/owner/users?page=${page}`,
    { method: 'GET', authScope: 'admin' },
  );
}

export function createOwnerAdmin(body: {
  full_name: string;
  username: string;
  email: string;
  password: string;
  is_active: boolean;
}) {
  return apiRequest<ManagedAdminUser>('/owner/users', {
    method: 'POST',
    body,
    authScope: 'admin',
  });
}

export function updateOwnerAdminStatus(id: string, is_active: boolean) {
  return apiRequest<ManagedAdminUser>(`/owner/users/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { is_active },
    authScope: 'admin',
  });
}

export function fetchOwnerStudents(page: number) {
  return apiRequest<{ students: ManagedStudentUser[]; has_more: boolean }>(
    `/owner/students?page=${page}`,
    { method: 'GET', authScope: 'admin' },
  );
}

export function updateOwnerStudentStatus(id: string, is_active: boolean) {
  return apiRequest<ManagedStudentUser>(`/owner/students/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { is_active },
    authScope: 'admin',
  });
}

export function fetchOwnerAssignments() {
  return apiRequest<LegacyAssignmentsData>('/owner/assignments', {
    method: 'GET',
    authScope: 'admin',
  });
}

export function assignLegacyContent(body: {
  kind: 'chapter' | 'exam';
  id: string;
  instructor_id: string;
}) {
  return apiRequest<{
    assigned: boolean;
    kind: 'chapter' | 'exam';
    id: string;
    instructor_id: string;
    assigned_lessons: number;
  }>('/owner/assignments', {
    method: 'POST',
    body,
    authScope: 'admin',
  });
}

export function fetchOwnerSettings() {
  return apiRequest<{ allow_student_registration: boolean }>('/owner/settings', {
    method: 'GET',
    authScope: 'admin',
  });
}

export function updateOwnerSettings(body: { allow_student_registration: boolean }) {
  return apiRequest<{ allow_student_registration: boolean }>('/owner/settings', {
    method: 'PATCH',
    body,
    authScope: 'admin',
  });
}

export function fetchOwnerAuditLogs(page: number) {
  return apiRequest<{ logs: SystemAuditLogItem[]; has_more: boolean }>(
    `/owner/audit-logs?page=${page}`,
    { method: 'GET', authScope: 'admin' },
  );
}
