import { apiRequest } from './httpClient';
import type { StudentUser } from './studentAuth.api';

export type LessonProgressStatus = 'in_progress' | 'completed';
export type LessonKind = 'curriculum' | 'everyday';

export interface StudentDashboardData {
  student: StudentUser;
  grade_summary: {
    grade_id: number;
    total_chapters: number;
    total_lessons: number;
    completed_lessons: number;
    available_exams: number;
  };
  continue_lesson: {
    lesson_id: string;
    slug: string;
    title: string;
    estimated_minutes: number;
    lesson_kind: LessonKind;
    chapter_title: string;
    chapter_symbol: string | null;
    chapter_order_index: number;
    grade_id: number;
    status: LessonProgressStatus;
    last_viewed_at: string;
  } | null;
  recent_attempts: Array<{
    id: string;
    exam_id: string;
    exam_title: string;
    grade_id: number;
    category: string;
    status: 'in_progress' | 'submitted';
    score: number | null;
    max_score: number;
    correct_count: number;
    started_at: string;
    submitted_at: string | null;
  }>;
}

export interface ChapterWithLessons {
  id: string;
  grade_id: number;
  order_index: number;
  symbol: string | null;
  title: string;
  slug: string;
  description: string | null;
  total_lessons: number;
  completed_lessons: number;
  lessons: Array<{
    id: string;
    order_index: number;
    title: string;
    slug: string;
    summary: string | null;
    estimated_minutes: number;
    lesson_kind: LessonKind;
    progress_status: LessonProgressStatus | null;
  }>;
}

export interface StudentLessonEndQuiz {
  exam_id: string;
  title: string;
  duration_minutes: number;
  question_count: number;
  latest_attempt: {
    attempt_id: string;
    status: 'in_progress' | 'submitted';
    score: number | null;
    max_score: number;
    submitted_at: string | null;
  } | null;
}

export interface StudentLessonDetail {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content_md: string;
  mindmap_url: string | null;
  estimated_minutes: number;
  lesson_kind: LessonKind;
  updated_at: string;
  progress_status: LessonProgressStatus;
  chapter: {
    id: string;
    grade_id: number;
    order_index: number;
    symbol: string | null;
    title: string;
    slug: string;
  };
  chapter_lessons: Array<{
    id: string;
    order_index: number;
    title: string;
    slug: string;
    estimated_minutes: number;
    lesson_kind: LessonKind;
    progress_status: LessonProgressStatus | null;
  }>;
  videos: Array<{
    id: string;
    title: string;
    source_type: string;
    source_url: string;
    thumbnail_url: string | null;
    duration_seconds: number;
  }>;
  end_quiz: StudentLessonEndQuiz | null;
}

export function fetchStudentDashboard(): Promise<StudentDashboardData> {
  return apiRequest<StudentDashboardData>('/student/dashboard', { method: 'GET' });
}

export function fetchStudentGradeChapters(
  gradeId: number,
  kind?: 'all' | LessonKind,
): Promise<ChapterWithLessons[]> {
  const qs = kind && kind !== 'all' ? `?kind=${encodeURIComponent(kind)}` : '';
  return apiRequest<ChapterWithLessons[]>(`/student/grades/${gradeId}/chapters${qs}`, {
    method: 'GET',
  });
}

export function fetchStudentLesson(slug: string): Promise<StudentLessonDetail> {
  return apiRequest<StudentLessonDetail>(`/student/lessons/${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
}

export function updateStudentLessonProgress(
  lessonId: string,
  status: LessonProgressStatus,
): Promise<{
  lesson_id: string;
  status: LessonProgressStatus;
  last_viewed_at: string;
  completed_at: string | null;
}> {
  return apiRequest(`/student/lessons/${encodeURIComponent(lessonId)}/progress`, {
    method: 'POST',
    body: { status },
  });
}
