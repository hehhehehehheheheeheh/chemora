import {
  getStudentAchievementActivitySnapshot,
  type StudentAchievementActivitySnapshot,
} from './studentAchievements.repository.js';

export const XP_PER_LEVEL = 100 as const;
export const XP_PER_LESSON = 10 as const;
export const XP_PER_EXAM = 20 as const;
export const XP_PER_MISTAKE = 5 as const;
export const XP_PER_LAB = 10 as const;

export type XpBreakdownKey = 'lessons' | 'exams' | 'mistakes' | 'labs';
export type AchievementBadgeCategory = 'lessons' | 'exams' | 'mistakes' | 'labs' | 'overall';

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

export interface StudentAchievementsData {
  total_xp: number;
  level: number;
  level_title: string;
  xp_per_level: 100;
  xp_in_level: number;
  xp_to_next_level: number;
  progress_percent: number;
  privacy_note: string;
  stats: {
    completed_lessons: number;
    completed_exams: number;
    resolved_mistakes: number;
    completed_lab_simulations: number;
    total_submitted_attempts: number;
  };
  xp_breakdown: XpBreakdownItem[];
  badges: AchievementBadgeItem[];
}

const PRIVACY_NOTE =
  'Điểm XP và huy hiệu chỉ hiển thị riêng với bạn để theo dõi tiến bộ cá nhân — không có bảng xếp hạng công khai.';

export function getLevelTitle(level: number): string {
  if (level <= 1) return 'Người mới nhập môn';
  if (level === 2) return 'Học viên tích cực';
  if (level === 3) return 'Nhà thực hành Hóa học';
  if (level === 4) return 'Chuyên viên phân tích';
  if (level === 5) return 'Nhà nghiên cứu trẻ';
  return 'Bậc thầy phòng thí nghiệm';
}

function buildBadge(
  id: string,
  title: string,
  description: string,
  category: AchievementBadgeCategory,
  rawProgress: number,
  target: number,
): AchievementBadgeItem {
  const progress = Math.max(0, Math.min(rawProgress, target));
  return {
    id,
    title,
    description,
    category,
    earned: rawProgress >= target,
    progress,
    target,
  };
}

export function computeStudentAchievements(
  snapshot: StudentAchievementActivitySnapshot,
): StudentAchievementsData {
  const completedLessons = Math.max(0, snapshot.completedLessons);
  const completedExams = Math.max(0, snapshot.completedExams);
  const resolvedMistakes = Math.max(0, snapshot.resolvedMistakes);
  const completedLabSimulations = Math.max(0, snapshot.completedLabSimulations);
  const totalSubmittedAttempts = Math.max(0, snapshot.totalSubmittedAttempts);

  const lessonsXp = completedLessons * XP_PER_LESSON;
  const examsXp = completedExams * XP_PER_EXAM;
  const mistakesXp = resolvedMistakes * XP_PER_MISTAKE;
  const labsXp = completedLabSimulations * XP_PER_LAB;

  const totalXp = lessonsXp + examsXp + mistakesXp + labsXp;
  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpInLevel = totalXp % XP_PER_LEVEL;
  const xpToNextLevel = XP_PER_LEVEL - xpInLevel;
  const progressPercent = xpInLevel;

  const activeCategoryCount =
    (completedLessons >= 1 ? 1 : 0) +
    (completedExams >= 1 ? 1 : 0) +
    (resolvedMistakes >= 1 ? 1 : 0) +
    (completedLabSimulations >= 1 ? 1 : 0);

  const xpBreakdown: XpBreakdownItem[] = [
    {
      key: 'lessons',
      label: 'Bài học đã hoàn thành',
      count: completedLessons,
      xp_per_item: XP_PER_LESSON,
      total_xp: lessonsXp,
    },
    {
      key: 'exams',
      label: 'Đề luyện tập & kiểm tra',
      count: completedExams,
      xp_per_item: XP_PER_EXAM,
      total_xp: examsXp,
    },
    {
      key: 'mistakes',
      label: 'Câu sai đã khắc phục',
      count: resolvedMistakes,
      xp_per_item: XP_PER_MISTAKE,
      total_xp: mistakesXp,
    },
    {
      key: 'labs',
      label: 'Thí nghiệm ảo đã lưu',
      count: completedLabSimulations,
      xp_per_item: XP_PER_LAB,
      total_xp: labsXp,
    },
  ];

  const badges: AchievementBadgeItem[] = [
    buildBadge(
      'first_lesson',
      'Khởi đầu lý thuyết',
      'Hoàn thành bài học lý thuyết đầu tiên của bạn.',
      'lessons',
      completedLessons,
      1,
    ),
    buildBadge(
      'lesson_explorer',
      'Chăm chỉ đọc bài',
      'Hoàn thành 5 bài học lý thuyết khác nhau.',
      'lessons',
      completedLessons,
      5,
    ),
    buildBadge(
      'first_exam',
      'Lần đầu thử sức',
      'Hoàn thành và nộp bài luyện tập hoặc đề kiểm tra đầu tiên.',
      'exams',
      completedExams,
      1,
    ),
    buildBadge(
      'exam_veteran',
      'Bản lĩnh phòng thi',
      'Hoàn thành 3 đề thi hoặc bài luyện tập khác nhau.',
      'exams',
      completedExams,
      3,
    ),
    buildBadge(
      'first_mistake_fixed',
      'Gỡ rối câu sai',
      'Ôn tập và đánh dấu đã hiểu câu hỏi sai đầu tiên trong sổ tay.',
      'mistakes',
      resolvedMistakes,
      1,
    ),
    buildBadge(
      'mistake_master',
      'Làm chủ lỗ hổng',
      'Khắc phục vững vàng 5 câu hỏi sai trong sổ tay.',
      'mistakes',
      resolvedMistakes,
      5,
    ),
    buildBadge(
      'lab_pioneer',
      'Nhà thí nghiệm ảo',
      'Thực hành và lưu kết quả từ 2 thí nghiệm ảo khác nhau trong Phòng Lab.',
      'labs',
      completedLabSimulations,
      2,
    ),
    buildBadge(
      'chemora_all_rounder',
      'Học tập toàn diện',
      'Trải nghiệm đủ 4 mảng: học lý thuyết, làm đề, sửa câu sai và thực hành Lab.',
      'overall',
      activeCategoryCount,
      4,
    ),
  ];

  return {
    total_xp: totalXp,
    level,
    level_title: getLevelTitle(level),
    xp_per_level: XP_PER_LEVEL,
    xp_in_level: xpInLevel,
    xp_to_next_level: xpToNextLevel,
    progress_percent: progressPercent,
    privacy_note: PRIVACY_NOTE,
    stats: {
      completed_lessons: completedLessons,
      completed_exams: completedExams,
      resolved_mistakes: resolvedMistakes,
      completed_lab_simulations: completedLabSimulations,
      total_submitted_attempts: totalSubmittedAttempts,
    },
    xp_breakdown: xpBreakdown,
    badges,
  };
}

export async function getStudentAchievements(studentId: string): Promise<StudentAchievementsData> {
  const snapshot = await getStudentAchievementActivitySnapshot(studentId);
  return computeStudentAchievements(snapshot);
}
