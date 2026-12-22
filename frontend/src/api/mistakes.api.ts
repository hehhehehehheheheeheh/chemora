import { apiRequest } from './httpClient';
import type { QuestionType } from './studentExams.api';

export type MistakeDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type MistakeStatusFilter = 'all' | 'unresolved' | 'resolved';

export interface MistakeQuestionContent {
  prompt_md: string;
  image_url?: string;
  options?: Array<{ id: string; text_md: string }>;
  statements?: Array<{ id: string; text_md: string }>;
  unit?: string;
}

export interface StudentMistakeItem {
  question_id: string;
  grade_id: number;
  chapter_id: string | null;
  chapter_title: string | null;
  topic: string;
  type: QuestionType;
  difficulty: MistakeDifficulty;
  content_json: MistakeQuestionContent;
  wrong_count: number;
  latest_wrong_at: string;
  latest_submitted_value: unknown;
  was_skipped: boolean;
  is_partial: boolean;
  latest_attempt_id: string;
  latest_exam_id: string;
  latest_exam_title: string;
  is_resolved: boolean;
  resolved_at: string | null;
  last_reviewed_at: string | null;
  retry_count: number;
  correct_retry_count: number;
  last_retry_is_correct: boolean | null;
  in_active_attempt: boolean;
}

export interface MistakeTopicSummary {
  topic: string;
  grade_id: number;
  unresolved_count: number;
  total_count: number;
}

export interface MistakeSummary {
  total_saved: number;
  resolved_count: number;
  unresolved_count: number;
  improvement_rate: number;
  by_topic: MistakeTopicSummary[];
}

export interface MistakeFiltersMeta {
  topics: string[];
  chapters: Array<{ id: string; title: string; grade_id: number }>;
}

export interface StudentMistakesResponse {
  items: StudentMistakeItem[];
  summary: MistakeSummary;
  filters_meta: MistakeFiltersMeta;
}

export interface StudentMistakesFilters {
  grade?: 10 | 11 | 12;
  chapter_id?: string;
  topic?: string;
  difficulty?: MistakeDifficulty;
  status?: MistakeStatusFilter;
  search?: string;
}

export interface MistakeSolutionResponse {
  question_id: string;
  answer_key_json: Record<string, unknown>;
  explanation_md: string | null;
}

export interface UpdateMistakeStatusResponse {
  question_id: string;
  is_resolved: boolean;
  resolved_at: string | null;
  last_reviewed_at: string;
  retry_count: number;
  correct_retry_count: number;
  last_retry_is_correct: boolean | null;
}

export type RetryMistakeValue = string | number | boolean | Record<string, boolean> | null;

export interface RetryMistakeResponse {
  question_id: string;
  is_correct: boolean;
  submitted_value: unknown;
  answer_key_json: Record<string, unknown>;
  explanation_md: string | null;
  retry_count: number;
  correct_retry_count: number;
  is_resolved: boolean;
}

export const studentMistakesQueryKeys = {
  all: ['student', 'mistakes'] as const,
  list: (filters: StudentMistakesFilters) => ['student', 'mistakes', 'list', filters] as const,
  solution: (questionId: string) => ['student', 'mistakes', 'solution', questionId] as const,
};

export function fetchStudentMistakes(
  filters: StudentMistakesFilters = {},
): Promise<StudentMistakesResponse> {
  const params = new URLSearchParams();
  if (filters.grade !== undefined) params.set('grade', String(filters.grade));
  if (filters.chapter_id) params.set('chapter_id', filters.chapter_id);
  if (filters.topic) params.set('topic', filters.topic);
  if (filters.difficulty) params.set('difficulty', filters.difficulty);
  if (filters.status) params.set('status', filters.status);
  if (filters.search?.trim()) params.set('search', filters.search.trim());
  const qs = params.toString();
  return apiRequest<StudentMistakesResponse>(`/student/mistakes${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export function fetchMistakeSolution(questionId: string): Promise<MistakeSolutionResponse> {
  return apiRequest<MistakeSolutionResponse>(
    `/student/mistakes/${encodeURIComponent(questionId)}/solution`,
    { method: 'GET' },
  );
}

export function updateMistakeResolved(
  questionId: string,
  isResolved: boolean,
): Promise<UpdateMistakeStatusResponse> {
  return apiRequest<UpdateMistakeStatusResponse>(
    `/student/mistakes/${encodeURIComponent(questionId)}`,
    {
      method: 'PATCH',
      body: { is_resolved: isResolved },
    },
  );
}

export function retryStudentMistake(
  questionId: string,
  value: RetryMistakeValue,
): Promise<RetryMistakeResponse> {
  return apiRequest<RetryMistakeResponse>(
    `/student/mistakes/${encodeURIComponent(questionId)}/retry`,
    {
      method: 'POST',
      body: { value },
    },
  );
}
