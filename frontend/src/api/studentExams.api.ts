import { apiRequest } from './httpClient';

export type ExamCategory = 'practice' | 'chapter_test' | 'semester' | 'thpt_mock';
export type QuestionType = 'mcq' | 'true_false_4' | 'short_calc' | 'essay' | 'matching';
export type DraftAnswerValue = string | Record<string, boolean>;
export type DraftAnswerMap = Record<string, DraftAnswerValue>;

export interface StudentExamSummary {
  id: string;
  grade_id: number;
  chapter_id: string | null;
  category: ExamCategory;
  title: string;
  duration_minutes: number;
  total_points: number;
  question_count: number;
  active_attempt_id: string | null;
  latest_attempt: {
    id: string;
    score: number | null;
    max_score: number;
    submitted_at: string | null;
  } | null;
}

export interface StudentAttemptHistoryItem {
  attempt_id: string;
  exam_id: string;
  exam_title: string;
  grade_id: number;
  category: ExamCategory;
  status: 'in_progress' | 'submitted';
  score: number | null;
  max_score: number;
  correct_count: number;
  is_overtime: boolean;
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
}

export interface PublicQuestionItem {
  id: string;
  order_index: number;
  type: QuestionType;
  difficulty: string;
  points: number;
  content_json: {
    prompt_md: string;
    image_url?: string;
    options?: Array<{ id: string; text_md: string }>;
    statements?: Array<{ id: string; text_md: string }>;
    unit?: string;
  };
}

export interface ActiveExamAttempt {
  attempt_id: string;
  status: 'in_progress';
  started_at: string;
  expires_at: string;
  server_now: string;
  draft_answers: DraftAnswerMap;
  exam: {
    id: string;
    title: string;
    grade_id: number;
    category: ExamCategory;
    duration_minutes: number;
    max_score: number;
  };
  questions: PublicQuestionItem[];
}

export interface SaveDraftResponse {
  attempt_id: string;
  saved_at: string;
  draft_answers: DraftAnswerMap;
}

export interface GradedQuestionResult {
  question_id: string;
  order_index: number;
  type: QuestionType;
  points: number;
  content_json: PublicQuestionItem['content_json'];
  submitted_value: unknown;
  answer_key_json: Record<string, unknown>;
  explanation_md: string | null;
  is_correct: boolean | null;
  earned_points: number;
}

export interface ExamAttemptResult {
  attempt_id: string;
  exam: {
    id: string;
    title: string;
    grade_id: number;
    category: ExamCategory;
  };
  score: number;
  max_score: number;
  correct_count: number;
  total_questions: number;
  started_at: string;
  submitted_at: string | null;
  is_overtime: boolean;
  results: GradedQuestionResult[];
}

export function fetchStudentExams(filters?: {
  grade?: number;
  category?: ExamCategory;
}): Promise<StudentExamSummary[]> {
  const params = new URLSearchParams();
  if (filters?.grade) params.set('grade', String(filters.grade));
  if (filters?.category) params.set('category', filters.category);
  const qs = params.toString();
  return apiRequest<StudentExamSummary[]>(`/student/exams${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export function fetchStudentAttemptHistory(): Promise<StudentAttemptHistoryItem[]> {
  return apiRequest<StudentAttemptHistoryItem[]>('/student/attempts', {
    method: 'GET',
  });
}

export function startStudentExamAttempt(examId: string): Promise<ActiveExamAttempt> {
  return apiRequest<ActiveExamAttempt>(`/student/exams/${encodeURIComponent(examId)}/attempts`, {
    method: 'POST',
    body: {},
  });
}

export function fetchActiveExamAttempt(attemptId: string): Promise<ActiveExamAttempt> {
  return apiRequest<ActiveExamAttempt>(`/student/attempts/${encodeURIComponent(attemptId)}`, {
    method: 'GET',
  });
}

export function saveExamAttemptDraft(
  attemptId: string,
  answers: Record<string, string | Record<string, boolean> | null>,
): Promise<SaveDraftResponse> {
  return apiRequest<SaveDraftResponse>(
    `/student/attempts/${encodeURIComponent(attemptId)}/draft`,
    {
      method: 'PATCH',
      body: { answers },
    },
  );
}

export function submitStudentExamAttempt(
  attemptId: string,
  answers: Array<{
    question_id: string;
    value: string | number | boolean | Record<string, boolean | string | number> | null;
  }>,
): Promise<ExamAttemptResult> {
  return apiRequest<ExamAttemptResult>(`/student/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    body: { answers },
  });
}

export function fetchStudentAttemptResult(attemptId: string): Promise<ExamAttemptResult> {
  return apiRequest<ExamAttemptResult>(
    `/student/attempts/${encodeURIComponent(attemptId)}/result`,
    { method: 'GET' },
  );
}
