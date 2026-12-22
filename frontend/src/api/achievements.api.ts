import { apiRequest } from './httpClient';

export type XpBreakdownKey = 'lessons' | 'exams' | 'mistakes' | 'labs';
export type AchievementBadgeCategory = 'lessons' | 'exams' | 'mistakes' | 'labs' | 'overall';

export interface StudentAchievementsStats {
  completed_lessons: number;
  completed_exams: number;
  resolved_mistakes: number;
  completed_lab_simulations: number;
  total_submitted_attempts: number;
}

export interface XpBreakdownItem {
  key: XpBreakdownKey;
  label: string;
  count: number;
  xp_per_item: number;
  total_xp: number;
}

export interface AchievementBadgeItem {
  id: string;
  title: string;
  description: string;
  category: AchievementBadgeCategory;
  earned: boolean;
  progress: number;
  target: number;
}

export interface StudentAchievementsResponse {
  total_xp: number;
  level: number;
  level_title: string;
  xp_per_level: 100;
  xp_in_level: number;
  xp_to_next_level: number;
  progress_percent: number;
  privacy_note: string;
  stats: StudentAchievementsStats;
  xp_breakdown: XpBreakdownItem[];
  badges: AchievementBadgeItem[];
}

export const studentAchievementsQueryKeys = {
  all: ['student', 'achievements'] as const,
  summary: () => ['student', 'achievements', 'summary'] as const,
};

export function fetchStudentAchievements(): Promise<StudentAchievementsResponse> {
  return apiRequest<StudentAchievementsResponse>('/student/achievements', {
    method: 'GET',
    authScope: 'student',
  });
}
