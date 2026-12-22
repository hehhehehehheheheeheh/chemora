import { apiRequest } from './httpClient';

export type ClassArchiveFilter = 'active' | 'archived' | 'all';
export type AssignmentSubmissionStatus = 'on_time' | 'late' | 'in_progress' | 'pending';

// ---------- Admin Types ----------

export interface AdminClassSummary {
  id: string;
  grade_id: number;
  name: string;
  description: string | null;
  join_code: string;
  is_archived: boolean;
  member_count: number;
  assignment_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminClassMember {
  student_id: string;
  full_name: string;
  username: string;
  grade_id?: number | null;
  joined_at: string;
}

export interface AdminClassAssignmentStats {
  total_members: number;
  submitted_count: number;
  on_time_count: number;
  late_count: number;
  in_progress_count: number;
  pending_count: number;
  avg_score: number | null;
  max_score: number;
}

export interface AdminClassAssignment {
  id: string;
  exam_id: string;
  exam_title?: string;
  exam_grade_id?: number;
  exam_category?: string;
  exam_is_published?: boolean;
  title: string;
  instructions: string | null;
  due_at: string | null;
  created_at: string;
  stats?: AdminClassAssignmentStats;
}

export interface AdminClassDetail extends AdminClassSummary {
  members: AdminClassMember[];
  assignments: AdminClassAssignment[];
}

export interface CreateAdminClassPayload {
  name: string;
  grade_id: number;
  description?: string;
}

export interface UpdateAdminClassPayload {
  name?: string;
  grade_id?: number;
  description?: string | null;
  is_archived?: boolean;
}

export interface CreateAdminClassAssignmentPayload {
  exam_id: string;
  title?: string;
  instructions?: string;
  due_at?: string | null;
}

export interface AdminAssignmentReportRow {
  student_id: string;
  full_name: string;
  username: string;
  status: AssignmentSubmissionStatus;
  attempt_id: string | null;
  score: number | null;
  max_score: number;
  started_at: string | null;
  submitted_at: string | null;
  is_late: boolean;
  teacher_feedback: string | null;
  feedback_updated_at: string | null;
}

export interface AdminAssignmentReport {
  class_info: {
    id: string;
    name: string;
    grade_id: number;
  };
  assignment: {
    id: string;
    title: string;
    exam_id: string;
    exam_title: string;
    instructions: string | null;
    due_at: string | null;
    created_at: string;
    max_score: number;
  };
  summary: {
    total_members: number;
    submitted_count: number;
    on_time_count: number;
    late_count: number;
    in_progress_count: number;
    pending_count: number;
    avg_score: number | null;
  };
  rows: AdminAssignmentReportRow[];
}

export interface UpdateAssignmentFeedbackResponse {
  student_id?: string;
  teacher_feedback?: string | null;
  feedback_updated_at?: string | null;
}

// ---------- Student Types ----------

export interface StudentClassSummary {
  id: string;
  grade_id: number;
  name: string;
  description: string | null;
  instructor_name: string;
  is_archived: boolean;
  joined_at: string;
  assignment_count: number;
  pending_count: number;
}

export interface JoinStudentClassResponse {
  class_id: string;
  name: string;
  already_joined: boolean;
}

export interface StudentClassAssignment {
  id: string;
  exam_id: string;
  exam_title: string;
  exam_category: string;
  duration_minutes: number;
  total_points: number;
  exam_is_published: boolean;
  title: string;
  instructions: string | null;
  due_at: string | null;
  created_at: string;
  status: AssignmentSubmissionStatus;
  attempt_id: string | null;
  score: number | null;
  max_score: number;
  submitted_at: string | null;
  is_late: boolean;
  teacher_feedback: string | null;
  feedback_updated_at: string | null;
}

export interface StudentClassDetail {
  id: string;
  grade_id: number;
  name: string;
  description: string | null;
  instructor_name: string;
  is_archived: boolean;
  joined_at: string;
  assignments: StudentClassAssignment[];
}

export interface StartStudentAssignmentResponse {
  already_submitted: boolean;
  attempt_id: string;
  exam_id: string;
  resumed?: boolean;
}

// ---------- React Query Keys ----------

export const adminClassesQueryKeys = {
  all: ['admin', 'classes'] as const,
  list: (archived: ClassArchiveFilter = 'active') => ['admin', 'classes', 'list', archived] as const,
  detail: (classId: string) => ['admin', 'classes', 'detail', classId] as const,
  report: (classId: string, assignmentId: string) =>
    ['admin', 'classes', 'report', classId, assignmentId] as const,
};

export const studentClassesQueryKeys = {
  all: ['student', 'classes'] as const,
  list: () => ['student', 'classes', 'list'] as const,
  detail: (classId: string) => ['student', 'classes', 'detail', classId] as const,
};

// ---------- Admin Endpoints ----------

export function fetchAdminClasses(
  archived: ClassArchiveFilter = 'active',
): Promise<AdminClassSummary[]> {
  const params = new URLSearchParams();
  params.set('archived', archived);
  return apiRequest<AdminClassSummary[]>(`/admin/classes?${params.toString()}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function createAdminClass(payload: CreateAdminClassPayload): Promise<AdminClassSummary> {
  return apiRequest<AdminClassSummary>('/admin/classes', {
    method: 'POST',
    body: payload,
    authScope: 'admin',
  });
}

export function fetchAdminClassDetail(classId: string): Promise<AdminClassDetail> {
  return apiRequest<AdminClassDetail>(`/admin/classes/${encodeURIComponent(classId)}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function updateAdminClass(
  classId: string,
  payload: UpdateAdminClassPayload,
): Promise<AdminClassSummary> {
  return apiRequest<AdminClassSummary>(`/admin/classes/${encodeURIComponent(classId)}`, {
    method: 'PATCH',
    body: payload,
    authScope: 'admin',
  });
}

export function removeAdminClassMember(
  classId: string,
  studentId: string,
): Promise<{ removed: boolean }> {
  return apiRequest<{ removed: boolean }>(
    `/admin/classes/${encodeURIComponent(classId)}/members/${encodeURIComponent(studentId)}`,
    {
      method: 'DELETE',
      authScope: 'admin',
    },
  );
}

export function createAdminClassAssignment(
  classId: string,
  payload: CreateAdminClassAssignmentPayload,
): Promise<AdminClassAssignment> {
  return apiRequest<AdminClassAssignment>(
    `/admin/classes/${encodeURIComponent(classId)}/assignments`,
    {
      method: 'POST',
      body: payload,
      authScope: 'admin',
    },
  );
}

export function deleteAdminClassAssignment(
  classId: string,
  assignmentId: string,
): Promise<{ deleted?: boolean }> {
  return apiRequest<{ deleted?: boolean }>(
    `/admin/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}`,
    {
      method: 'DELETE',
      authScope: 'admin',
    },
  );
}

export function fetchAdminAssignmentReport(
  classId: string,
  assignmentId: string,
): Promise<AdminAssignmentReport> {
  return apiRequest<AdminAssignmentReport>(
    `/admin/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/report`,
    {
      method: 'GET',
      authScope: 'admin',
    },
  );
}

export function updateAdminAssignmentFeedback(
  classId: string,
  assignmentId: string,
  studentId: string,
  feedback: string | null,
): Promise<UpdateAssignmentFeedbackResponse> {
  return apiRequest<UpdateAssignmentFeedbackResponse>(
    `/admin/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/feedback/${encodeURIComponent(studentId)}`,
    {
      method: 'PATCH',
      body: { feedback },
      authScope: 'admin',
    },
  );
}

// ---------- Student Endpoints ----------

export function fetchStudentClasses(): Promise<StudentClassSummary[]> {
  return apiRequest<StudentClassSummary[]>('/student/classes', {
    method: 'GET',
    authScope: 'student',
  });
}

export function joinStudentClass(joinCode: string): Promise<JoinStudentClassResponse> {
  return apiRequest<JoinStudentClassResponse>('/student/classes/join', {
    method: 'POST',
    body: { join_code: joinCode },
    authScope: 'student',
  });
}

export function fetchStudentClassDetail(classId: string): Promise<StudentClassDetail> {
  return apiRequest<StudentClassDetail>(`/student/classes/${encodeURIComponent(classId)}`, {
    method: 'GET',
    authScope: 'student',
  });
}

export function startStudentClassAssignment(
  classId: string,
  assignmentId: string,
): Promise<StartStudentAssignmentResponse> {
  return apiRequest<StartStudentAssignmentResponse>(
    `/student/classes/${encodeURIComponent(classId)}/assignments/${encodeURIComponent(assignmentId)}/start`,
    {
      method: 'POST',
      body: {},
      authScope: 'student',
    },
  );
}
