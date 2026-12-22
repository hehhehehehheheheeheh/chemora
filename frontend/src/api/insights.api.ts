import { apiRequest } from './httpClient';
import type { ExamCategory } from './studentExams.api';

export type InsightDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type InsightGradeFilter = 10 | 11 | 12;

export interface TopicInsightItem {
  grade_id: number;
  topic: string;
  chapter_id: string | null;
  chapter_title: string | null;
  total_answered: number;
  correct_count: number;
  accuracy_rate: number;
  is_sufficient: boolean;
}

export interface DifficultyInsightItem {
  difficulty: InsightDifficulty;
  label: string;
  total_answered: number;
  correct_count: number;
  accuracy_rate: number | null;
}

export interface ScoreTrendPoint {
  attempt_id: string;
  exam_id: string;
  exam_title: string;
  grade_id: number;
  category: ExamCategory;
  score: number;
  max_score: number;
  percent_score: number;
  submitted_at: string;
}

export interface WeeklyReviewSuggestion {
  grade_id: number;
  topic: string;
  chapter_id: string | null;
  chapter_title: string | null;
  total_answered: number;
  correct_count: number;
  accuracy_rate: number;
  reason: string;
  mistakes_link: {
    grade_id: number;
    topic: string;
  };
  related_lesson: {
    id: string;
    title: string;
    slug: string;
    grade_id: number;
  } | null;
  related_exam: {
    id: string;
    title: string;
    grade_id: number;
    category: ExamCategory;
  } | null;
}

export interface StudentInsightsSummary {
  total_submitted_attempts: number;
  total_answered_questions: number;
  overall_accuracy_rate: number | null;
  average_percent_score: number | null;
  latest_percent_score: number | null;
  previous_percent_score: number | null;
  score_delta_percent: number | null;
  min_answers_for_diagnosis: number;
  has_enough_data_for_weakness: boolean;
}

export interface StudentInsightsResponse {
  grade_filter: InsightGradeFilter | null;
  summary: StudentInsightsSummary;
  topics: TopicInsightItem[];
  by_difficulty: DifficultyInsightItem[];
  score_trend: ScoreTrendPoint[];
  strengths: TopicInsightItem[];
  weak_topics: TopicInsightItem[];
  weekly_suggestions: WeeklyReviewSuggestion[];
}

export const studentInsightsQueryKeys = {
  all: ['student', 'insights'] as const,
  byGrade: (grade?: InsightGradeFilter) => ['student', 'insights', grade ?? 'all'] as const,
};

export function fetchStudentInsights(
  grade?: InsightGradeFilter,
): Promise<StudentInsightsResponse> {
  const qs = grade !== undefined ? `?grade=${encodeURIComponent(String(grade))}` : '';
  return apiRequest<StudentInsightsResponse>(`/student/insights${qs}`, {
    method: 'GET',
  });
}
