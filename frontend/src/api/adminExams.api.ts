import { apiRequest } from './httpClient';

export type AdminExamCategory = 'practice' | 'chapter_test' | 'semester' | 'thpt_mock';
export type AdminQuestionType = 'mcq' | 'true_false_4' | 'short_calc';
export type AdminQuestionDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface AdminExamSummary {
  id: string;
  grade_id: number;
  chapter_id: string | null;
  category: AdminExamCategory;
  title: string;
  duration_minutes: number;
  total_points: number;
  shuffle_questions: boolean;
  is_published: boolean;
  question_count: number;
  attempt_count: number;
  submitted_count: number;
  is_locked: boolean;
}

export interface McqQuestionInput {
  type: 'mcq';
  difficulty: AdminQuestionDifficulty;
  points: number;
  topic?: string | null;
  bank_item_id?: string | null;
  explanation_md?: string | null;
  content_json: {
    prompt_md: string;
    image_url?: string;
    options: Array<{ id: string; text_md: string }>;
  };
  answer_key_json: {
    correct_option: string;
  };
}

export interface TrueFalse4QuestionInput {
  type: 'true_false_4';
  difficulty: AdminQuestionDifficulty;
  points: number;
  topic?: string | null;
  bank_item_id?: string | null;
  explanation_md?: string | null;
  content_json: {
    prompt_md: string;
    image_url?: string;
    statements: Array<{ id: 'a' | 'b' | 'c' | 'd'; text_md: string }>;
  };
  answer_key_json: {
    answers: {
      a: boolean;
      b: boolean;
      c: boolean;
      d: boolean;
    };
  };
}

export interface ShortCalcQuestionInput {
  type: 'short_calc';
  difficulty: AdminQuestionDifficulty;
  points: number;
  topic?: string | null;
  bank_item_id?: string | null;
  explanation_md?: string | null;
  content_json: {
    prompt_md: string;
    image_url?: string;
    unit?: string;
  };
  answer_key_json: {
    expected_value: number;
    tolerance: number;
  };
}

export type AdminExamQuestionInput =
  | McqQuestionInput
  | TrueFalse4QuestionInput
  | ShortCalcQuestionInput;

export interface AdminExamQuestionDetail {
  id: string;
  order_index: number;
  type: AdminQuestionType;
  difficulty: AdminQuestionDifficulty;
  points: number;
  topic?: string | null;
  bank_item_id?: string | null;
  content_json: Record<string, unknown>;
  answer_key_json: Record<string, unknown>;
  explanation_md: string | null;
}

export interface AdminExamDetail extends AdminExamSummary {
  questions: AdminExamQuestionDetail[];
}

export interface UpsertAdminExamPayload {
  title: string;
  grade_id: number;
  chapter_id?: string | null;
  category: AdminExamCategory;
  duration_minutes: number;
  shuffle_questions?: boolean;
  is_published: boolean;
  questions: AdminExamQuestionInput[];
}

export interface AdminExamAttemptRow {
  attempt_id: string;
  student_name: string;
  status: 'in_progress' | 'submitted';
  score: number | null;
  max_score: number;
  correct_count: number;
  is_overtime: boolean;
  started_at: string;
  submitted_at: string | null;
}

export interface AdminExamResultsData {
  exam: {
    id: string;
    title: string;
    grade_id: number;
    category: AdminExamCategory;
    duration_minutes: number;
    total_points: number;
    is_published: boolean;
  };
  summary: {
    total_attempts: number;
    submitted_count: number;
    avg_score: number;
    max_score: number;
    pass_rate: number;
  };
  attempts: AdminExamAttemptRow[];
}

export function fetchAdminExams(filters?: {
  grade?: number;
  category?: AdminExamCategory;
  status?: 'all' | 'published' | 'draft';
}): Promise<AdminExamSummary[]> {
  const params = new URLSearchParams();
  if (filters?.grade) params.set('grade', String(filters.grade));
  if (filters?.category) params.set('category', filters.category);
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  const qs = params.toString();
  return apiRequest<AdminExamSummary[]>(`/admin/exams${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export function fetchAdminExamDetail(id: string): Promise<AdminExamDetail> {
  return apiRequest<AdminExamDetail>(`/admin/exams/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export function createAdminExam(payload: UpsertAdminExamPayload): Promise<AdminExamDetail> {
  return apiRequest<AdminExamDetail>('/admin/exams', {
    method: 'POST',
    body: payload,
  });
}

export function updateAdminExam(
  id: string,
  payload: UpsertAdminExamPayload,
): Promise<AdminExamDetail> {
  return apiRequest<AdminExamDetail>(`/admin/exams/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export function duplicateAdminExam(id: string): Promise<AdminExamDetail> {
  return apiRequest<AdminExamDetail>(`/admin/exams/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
    body: {},
  });
}

export function publishAdminExam(id: string, isPublished: boolean): Promise<AdminExamSummary> {
  return apiRequest<AdminExamSummary>(`/admin/exams/${encodeURIComponent(id)}/publish`, {
    method: 'PATCH',
    body: { is_published: isPublished },
  });
}

export function fetchAdminExamResults(id: string): Promise<AdminExamResultsData> {
  return apiRequest<AdminExamResultsData>(`/admin/exams/${encodeURIComponent(id)}/results`, {
    method: 'GET',
  });
}
