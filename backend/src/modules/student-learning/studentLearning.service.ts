import type { LessonKind, LessonProgressStatus } from '../../db/schema.js';
import type { StudentUserContext } from '../../plugins/studentAuth.js';
import { AppError } from '../../utils/errors.js';
import { finalizeExpiredTimedAttemptIfNeeded } from '../student-exams/studentExams.service.js';
import {
  countPublishedExamsByGrade,
  findLastViewedPublishedLesson,
  findPublishedEndQuizForLesson,
  findPublishedLessonById,
  findPublishedLessonBySlug,
  findStudentLatestAttemptForExam,
  listPublishedChaptersByGrade,
  listPublishedLessonsByChapterIds,
  listPublishedVideosForLesson,
  listStudentProgressForLessons,
  listStudentRecentExamAttempts,
  upsertLessonProgressRecord,
} from './studentLearning.repository.js';

export async function getGradeChaptersForStudent(
  studentId: string,
  gradeId: number,
  kind: 'all' | LessonKind = 'all',
) {
  const chapterRows = await listPublishedChaptersByGrade(gradeId);
  const chapterIds = chapterRows.map((c) => c.id);
  const lessonRows = await listPublishedLessonsByChapterIds(chapterIds, kind);
  const lessonIds = lessonRows.map((l) => l.id);
  const progressRows = await listStudentProgressForLessons(studentId, lessonIds);

  const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));
  const lessonsByChapter = new Map<string, typeof lessonRows>();
  for (const lesson of lessonRows) {
    const arr = lessonsByChapter.get(lesson.chapterId) ?? [];
    arr.push(lesson);
    lessonsByChapter.set(lesson.chapterId, arr);
  }

  const mapped = chapterRows.map((chapter) => {
    const items = lessonsByChapter.get(chapter.id) ?? [];
    let completedCount = 0;
    const mappedLessons = items.map((lesson) => {
      const progress = progressMap.get(lesson.id);
      if (progress?.status === 'completed') completedCount += 1;
      return {
        id: lesson.id,
        order_index: lesson.orderIndex,
        title: lesson.title,
        slug: lesson.slug,
        summary: lesson.summary,
        estimated_minutes: lesson.estimatedMinutes,
        lesson_kind: lesson.lessonKind,
        progress_status: progress?.status ?? null,
      };
    });

    return {
      id: chapter.id,
      grade_id: chapter.gradeId,
      order_index: chapter.orderIndex,
      symbol: chapter.symbol,
      title: chapter.title,
      slug: chapter.slug,
      description: chapter.description,
      total_lessons: mappedLessons.length,
      completed_lessons: completedCount,
      lessons: mappedLessons,
    };
  });

  if (kind !== 'all') {
    return mapped.filter((chapter) => chapter.lessons.length > 0);
  }
  return mapped;
}

export async function getLessonDetailForStudent(studentId: string, slug: string) {
  const lesson = await findPublishedLessonBySlug(slug);
  if (!lesson) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học hoặc bài học chưa xuất bản.');
  }

  // Record view while preserving completed status
  const progress = await upsertLessonProgressRecord({
    studentId,
    lessonId: lesson.id,
    status: 'in_progress',
    preserveCompleted: true,
  });

  const [siblingLessons, lessonVideos, linkedQuiz] = await Promise.all([
    listPublishedLessonsByChapterIds([lesson.chapterId]),
    listPublishedVideosForLesson(lesson.id),
    findPublishedEndQuizForLesson(lesson.id),
  ]);

  const [siblingProgress, latestQuizAttempt] = await Promise.all([
    listStudentProgressForLessons(
      studentId,
      siblingLessons.map((s) => s.id),
    ),
    linkedQuiz ? findStudentLatestAttemptForExam(studentId, linkedQuiz.examId) : Promise.resolve(null),
  ]);
  const siblingProgressMap = new Map(siblingProgress.map((p) => [p.lessonId, p.status]));

  return {
    id: lesson.id,
    title: lesson.title,
    slug: lesson.slug,
    summary: lesson.summary,
    content_md: lesson.contentMd,
    mindmap_url: lesson.mindmapUrl,
    estimated_minutes: lesson.estimatedMinutes,
    lesson_kind: lesson.lessonKind,
    updated_at: lesson.updatedAt.toISOString(),
    progress_status: progress.status,
    chapter: {
      id: lesson.chapterId,
      grade_id: lesson.gradeId,
      order_index: lesson.chapterOrderIndex,
      symbol: lesson.chapterSymbol,
      title: lesson.chapterTitle,
      slug: lesson.chapterSlug,
    },
    chapter_lessons: siblingLessons.map((item) => ({
      id: item.id,
      order_index: item.orderIndex,
      title: item.title,
      slug: item.slug,
      estimated_minutes: item.estimatedMinutes,
      lesson_kind: item.lessonKind,
      progress_status: siblingProgressMap.get(item.id) ?? null,
    })),
    videos: lessonVideos.map((v) => ({
      id: v.id,
      title: v.title,
      source_type: v.sourceType,
      source_url: v.sourceUrl,
      thumbnail_url: v.thumbnailUrl,
      duration_seconds: v.durationSeconds,
    })),
    end_quiz: linkedQuiz
      ? {
          exam_id: linkedQuiz.examId,
          title: linkedQuiz.title,
          duration_minutes: linkedQuiz.durationMinutes,
          question_count: linkedQuiz.questionCount,
          latest_attempt: latestQuizAttempt
            ? {
                attempt_id: latestQuizAttempt.attemptId,
                status: latestQuizAttempt.status,
                score: latestQuizAttempt.score,
                max_score: latestQuizAttempt.maxScore,
                submitted_at: latestQuizAttempt.submittedAt
                  ? latestQuizAttempt.submittedAt.toISOString()
                  : null,
              }
            : null,
        }
      : null,
  };
}

export async function setStudentLessonProgress(
  studentId: string,
  lessonId: string,
  status: LessonProgressStatus,
) {
  const lesson = await findPublishedLessonById(lessonId);
  if (!lesson) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học hợp lệ.');
  }
  return upsertLessonProgressRecord({
    studentId,
    lessonId,
    status,
    preserveCompleted: false,
  });
}

export async function getStudentDashboard(student: StudentUserContext) {
  const targetGrade = student.grade_id ?? 10;

  const [chaptersWithProgress, lastViewed, recentAttempts, availableExamsCount] = await Promise.all(
    [
      getGradeChaptersForStudent(student.id, targetGrade),
      findLastViewedPublishedLesson(student.id),
      listStudentRecentExamAttempts(student.id, 5),
      countPublishedExamsByGrade(targetGrade),
    ],
  );

  for (const att of recentAttempts) {
    if (att.status === 'in_progress' && att.category !== 'practice') {
      const outcome = await finalizeExpiredTimedAttemptIfNeeded({
        id: att.id,
        examId: att.examId,
        status: att.status,
        examCategory: att.category,
        expiresAt: att.expiresAt,
        draftAnswersJson: att.draftAnswersJson,
      });
      if (outcome.finalized) {
        att.status = 'submitted';
        att.score = outcome.score;
        att.correctCount = outcome.correctCount;
        att.submittedAt = outcome.submittedAt;
      }
    }
  }

  const totalLessonsInGrade = chaptersWithProgress.reduce((sum, c) => sum + c.total_lessons, 0);
  const completedLessonsInGrade = chaptersWithProgress.reduce(
    (sum, c) => sum + c.completed_lessons,
    0,
  );

  return {
    student,
    grade_summary: {
      grade_id: targetGrade,
      total_chapters: chaptersWithProgress.length,
      total_lessons: totalLessonsInGrade,
      completed_lessons: completedLessonsInGrade,
      available_exams: availableExamsCount,
    },
    continue_lesson: lastViewed
      ? {
          lesson_id: lastViewed.lessonId,
          slug: lastViewed.slug,
          title: lastViewed.title,
          estimated_minutes: lastViewed.estimatedMinutes,
          lesson_kind: lastViewed.lessonKind,
          chapter_title: lastViewed.chapterTitle,
          chapter_symbol: lastViewed.chapterSymbol,
          chapter_order_index: lastViewed.chapterOrderIndex,
          grade_id: lastViewed.gradeId,
          status: lastViewed.status,
          last_viewed_at: lastViewed.lastViewedAt.toISOString(),
        }
      : null,
    recent_attempts: recentAttempts.map((a) => ({
      id: a.id,
      exam_id: a.examId,
      exam_title: a.examTitle,
      grade_id: a.gradeId,
      category: a.category,
      status: a.status,
      score: a.score,
      max_score: a.maxScore,
      correct_count: a.correctCount,
      started_at: a.startedAt.toISOString(),
      submitted_at: a.submittedAt ? a.submittedAt.toISOString() : null,
    })),
  };
}
