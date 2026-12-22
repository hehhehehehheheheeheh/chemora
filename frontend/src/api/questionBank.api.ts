import type { AdminQuestionDifficulty, AdminQuestionType } from './adminExams.api';
import { apiRequest } from './httpClient';

export interface QuestionBankItemStats {
  exam_usage_count: number;
  submitted_answer_count: number;
  correct_count: number;
  accuracy_rate: number | null;
}

export interface QuestionBankItem {
  id: string;
  grade_id: number;
  chapter_id: string | null;
  chapter_title: string | null;
  topic: string;
  type: AdminQuestionType;
  difficulty: AdminQuestionDifficulty;
  default_points: number;
  content_json: Record<string, unknown>;
  answer_key_json: Record<string, unknown>;
  explanation_md: string | null;
  created_at: string;
  updated_at: string;
  stats: QuestionBankItemStats;
}

export interface QuestionBankListData {
  items: QuestionBankItem[];
  topics: string[];
}

export interface QuestionBankFilters {
  grade?: number;
  chapter_id?: string;
  topic?: string;
  type?: AdminQuestionType;
  difficulty?: AdminQuestionDifficulty;
  search?: string;
}

export interface UpsertQuestionBankItemPayload {
  grade_id: number;
  chapter_id?: string | null;
  topic: string;
  type: AdminQuestionType;
  difficulty: AdminQuestionDifficulty;
  default_points: number;
  content_json: Record<string, unknown>;
  answer_key_json: Record<string, unknown>;
  explanation_md?: string | null;
}

export interface ImportQuestionBankPayload {
  items: UpsertQuestionBankItemPayload[];
}

export interface ImportQuestionBankResponse {
  imported_count: number;
  items: QuestionBankItem[];
}

export interface SampleQuestionBankPayload {
  grade_id: number;
  chapter_id?: string | null;
  topic?: string | null;
  know_count: number;
  understand_count: number;
  apply_count: number;
  exclude_ids?: string[];
}

export interface SampleQuestionBankResponse {
  items: QuestionBankItem[];
}

export const questionBankQueryKeys = {
  all: ['admin', 'question-bank'] as const,
  list: (filters: QuestionBankFilters) => ['admin', 'question-bank', 'list', filters] as const,
};

export function fetchQuestionBank(filters?: QuestionBankFilters): Promise<QuestionBankListData> {
  const params = new URLSearchParams();
  if (filters?.grade) params.set('grade', String(filters.grade));
  if (filters?.chapter_id) params.set('chapter_id', filters.chapter_id);
  if (filters?.topic) params.set('topic', filters.topic);
  if (filters?.type) params.set('type', filters.type);
  if (filters?.difficulty) params.set('difficulty', filters.difficulty);
  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  const qs = params.toString();
  return apiRequest<QuestionBankListData>(`/admin/question-bank${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export function createQuestionBankItem(
  payload: UpsertQuestionBankItemPayload,
): Promise<QuestionBankItem> {
  return apiRequest<QuestionBankItem>('/admin/question-bank', {
    method: 'POST',
    body: payload,
  });
}

export function updateQuestionBankItem(
  id: string,
  payload: UpsertQuestionBankItemPayload,
): Promise<QuestionBankItem> {
  return apiRequest<QuestionBankItem>(`/admin/question-bank/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteQuestionBankItem(id: string): Promise<{ deleted: boolean; id: string }> {
  return apiRequest<{ deleted: boolean; id: string }>(
    `/admin/question-bank/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export function importQuestionBankItems(
  payload: ImportQuestionBankPayload,
): Promise<ImportQuestionBankResponse> {
  return apiRequest<ImportQuestionBankResponse>('/admin/question-bank/import', {
    method: 'POST',
    body: payload,
  });
}

export function sampleQuestionBankItems(
  payload: SampleQuestionBankPayload,
): Promise<SampleQuestionBankResponse> {
  return apiRequest<SampleQuestionBankResponse>('/admin/question-bank/sample', {
    method: 'POST',
    body: payload,
  });
}
