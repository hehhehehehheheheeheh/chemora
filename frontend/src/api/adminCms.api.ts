import { apiRequest } from './httpClient';

export type LessonKind = 'curriculum' | 'everyday';

export interface AdminOverviewData {
  stats: {
    total_chapters: number;
    published_lessons: number;
    draft_lessons: number;
    total_materials: number;
    published_materials: number;
    total_exams: number;
    published_exams: number;
    active_game_rooms: number;
  };
  recent_lessons: Array<{
    id: string;
    title: string;
    slug: string;
    is_published: boolean;
    grade_id: number | null;
    chapter_title: string | null;
    updated_at: string;
  }>;
  recent_exams: Array<{
    id: string;
    title: string;
    grade_id: number;
    category: string;
    duration_minutes: number;
    is_published: boolean;
  }>;
}

export interface AdminChapter {
  id: string;
  grade_id: number;
  order_index: number;
  symbol: string | null;
  title: string;
  slug: string;
  description: string | null;
  is_published: boolean;
  lesson_count: number;
}

export interface AdminLessonSummary {
  id: string;
  chapter_id: string;
  grade_id: number;
  chapter_title: string;
  chapter_symbol: string | null;
  order_index: number;
  title: string;
  slug: string;
  summary: string | null;
  estimated_minutes: number;
  lesson_kind: LessonKind;
  is_published: boolean;
  updated_at: string;
}

export interface AdminLessonDetail {
  id: string;
  chapter_id: string;
  grade_id: number;
  chapter_title: string;
  order_index: number;
  title: string;
  slug: string;
  summary: string | null;
  content_md: string;
  mindmap_url: string | null;
  estimated_minutes: number;
  lesson_kind: LessonKind;
  is_published: boolean;
  end_quiz_exam_id: string | null;
  end_quiz_exam_title: string | null;
  updated_at: string;
}

export interface AdminLessonQuizCandidate {
  id: string;
  title: string;
  grade_id: number;
  chapter_id: string | null;
  duration_minutes: number;
  question_count: number;
}

export function fetchAdminOverview(): Promise<AdminOverviewData> {
  return apiRequest<AdminOverviewData>('/admin/overview', { method: 'GET' });
}

export function fetchAdminChapters(grade?: number): Promise<AdminChapter[]> {
  const qs = grade ? `?grade=${grade}` : '';
  return apiRequest<AdminChapter[]>(`/admin/chapters${qs}`, { method: 'GET' });
}

export function createAdminChapter(payload: {
  grade_id: number;
  order_index: number;
  symbol?: string | null;
  title: string;
  description?: string | null;
  is_published: boolean;
}): Promise<AdminChapter> {
  return apiRequest<AdminChapter>('/admin/chapters', {
    method: 'POST',
    body: payload,
  });
}

export function updateAdminChapter(
  id: string,
  payload: Partial<{
    grade_id: number;
    order_index: number;
    symbol: string | null;
    title: string;
    slug: string;
    description: string | null;
    is_published: boolean;
  }>,
): Promise<AdminChapter> {
  return apiRequest<AdminChapter>(`/admin/chapters/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteAdminChapter(id: string): Promise<{ deleted: boolean; id: string }> {
  return apiRequest<{ deleted: boolean; id: string }>(
    `/admin/chapters/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}

export function fetchAdminLessons(filters?: {
  grade?: number;
  chapter_id?: string;
  status?: 'all' | 'published' | 'draft';
  kind?: 'all' | LessonKind;
}): Promise<AdminLessonSummary[]> {
  const params = new URLSearchParams();
  if (filters?.grade) params.set('grade', String(filters.grade));
  if (filters?.chapter_id) params.set('chapter_id', filters.chapter_id);
  if (filters?.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters?.kind && filters.kind !== 'all') params.set('kind', filters.kind);
  const qs = params.toString();
  return apiRequest<AdminLessonSummary[]>(`/admin/lessons${qs ? `?${qs}` : ''}`, {
    method: 'GET',
  });
}

export function fetchAdminLessonQuizCandidates(
  grade?: number,
): Promise<AdminLessonQuizCandidate[]> {
  const qs = grade ? `?grade=${grade}` : '';
  return apiRequest<AdminLessonQuizCandidate[]>(`/admin/lessons/quiz-candidates${qs}`, {
    method: 'GET',
  });
}

export function fetchAdminLessonDetail(id: string): Promise<AdminLessonDetail> {
  return apiRequest<AdminLessonDetail>(`/admin/lessons/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
}

export function createAdminLesson(payload: {
  chapter_id: string;
  order_index: number;
  title: string;
  slug?: string;
  summary?: string | null;
  content_md: string;
  mindmap_url?: string | null;
  estimated_minutes: number;
  lesson_kind?: LessonKind;
  is_published: boolean;
  end_quiz_exam_id?: string | null;
}): Promise<AdminLessonDetail> {
  return apiRequest<AdminLessonDetail>('/admin/lessons', {
    method: 'POST',
    body: payload,
  });
}

export function updateAdminLesson(
  id: string,
  payload: Partial<{
    chapter_id: string;
    order_index: number;
    title: string;
    slug: string;
    summary: string | null;
    content_md: string;
    mindmap_url: string | null;
    estimated_minutes: number;
    lesson_kind: LessonKind;
    is_published: boolean;
    end_quiz_exam_id: string | null;
  }>,
): Promise<AdminLessonDetail> {
  return apiRequest<AdminLessonDetail>(`/admin/lessons/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteAdminLesson(id: string): Promise<{ deleted: boolean; id: string }> {
  return apiRequest<{ deleted: boolean; id: string }>(
    `/admin/lessons/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
}
