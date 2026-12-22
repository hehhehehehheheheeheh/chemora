import { and, asc, count, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  chapters,
  examAttempts,
  examQuestions,
  exams,
  lessonProgress,
  lessonQuizzes,
  lessons,
  videos,
  type LessonKind,
  type LessonProgressStatus,
} from '../../db/schema.js';

export async function listPublishedChaptersByGrade(gradeId: number) {
  return db
    .select({
      id: chapters.id,
      gradeId: chapters.gradeId,
      orderIndex: chapters.orderIndex,
      symbol: chapters.symbol,
      title: chapters.title,
      slug: chapters.slug,
      description: chapters.description,
    })
    .from(chapters)
    .where(and(eq(chapters.gradeId, gradeId), eq(chapters.isPublished, true)))
    .orderBy(asc(chapters.orderIndex));
}

export async function listPublishedLessonsByChapterIds(
  chapterIds: string[],
  kind?: 'all' | LessonKind,
) {
  if (chapterIds.length === 0) return [];
  const conditions = [inArray(lessons.chapterId, chapterIds), eq(lessons.isPublished, true)];
  if (kind && kind !== 'all') {
    conditions.push(eq(lessons.lessonKind, kind));
  }
  return db
    .select({
      id: lessons.id,
      chapterId: lessons.chapterId,
      orderIndex: lessons.orderIndex,
      title: lessons.title,
      slug: lessons.slug,
      summary: lessons.summary,
      estimatedMinutes: lessons.estimatedMinutes,
      lessonKind: lessons.lessonKind,
      updatedAt: lessons.updatedAt,
    })
    .from(lessons)
    .where(and(...conditions))
    .orderBy(asc(lessons.orderIndex));
}

export async function listStudentProgressForLessons(studentId: string, lessonIds: string[]) {
  if (lessonIds.length === 0) return [];
  return db
    .select({
      lessonId: lessonProgress.lessonId,
      status: lessonProgress.status,
      lastViewedAt: lessonProgress.lastViewedAt,
      completedAt: lessonProgress.completedAt,
    })
    .from(lessonProgress)
    .where(
      and(eq(lessonProgress.studentId, studentId), inArray(lessonProgress.lessonId, lessonIds)),
    );
}

export async function findPublishedLessonBySlug(slug: string) {
  const rows = await db
    .select({
      id: lessons.id,
      chapterId: lessons.chapterId,
      orderIndex: lessons.orderIndex,
      title: lessons.title,
      slug: lessons.slug,
      summary: lessons.summary,
      contentMd: lessons.contentMd,
      mindmapUrl: lessons.mindmapUrl,
      estimatedMinutes: lessons.estimatedMinutes,
      lessonKind: lessons.lessonKind,
      updatedAt: lessons.updatedAt,
      chapterTitle: chapters.title,
      chapterSlug: chapters.slug,
      chapterSymbol: chapters.symbol,
      chapterOrderIndex: chapters.orderIndex,
      gradeId: chapters.gradeId,
    })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(eq(lessons.slug, slug), eq(lessons.isPublished, true), eq(chapters.isPublished, true)),
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function findPublishedLessonById(lessonId: string) {
  const rows = await db
    .select({ id: lessons.id, chapterId: lessons.chapterId })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(
        eq(lessons.id, lessonId),
        eq(lessons.isPublished, true),
        eq(chapters.isPublished, true),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function listPublishedVideosForLesson(lessonId: string) {
  return db
    .select({
      id: videos.id,
      title: videos.title,
      sourceType: videos.sourceType,
      sourceUrl: videos.sourceUrl,
      thumbnailUrl: videos.thumbnailUrl,
      durationSeconds: videos.durationSeconds,
    })
    .from(videos)
    .where(and(eq(videos.lessonId, lessonId), eq(videos.isPublished, true)));
}

export async function upsertLessonProgressRecord(input: {
  studentId: string;
  lessonId: string;
  status: LessonProgressStatus;
  preserveCompleted?: boolean;
}) {
  const now = new Date();
  const existing = await db
    .select({
      status: lessonProgress.status,
      completedAt: lessonProgress.completedAt,
    })
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.studentId, input.studentId),
        eq(lessonProgress.lessonId, input.lessonId),
      ),
    )
    .limit(1);

  const current = existing[0];
  const nextStatus: LessonProgressStatus =
    input.preserveCompleted && current?.status === 'completed' ? 'completed' : input.status;
  const nextCompletedAt =
    nextStatus === 'completed' ? (current?.completedAt ?? now) : null;

  await db
    .insert(lessonProgress)
    .values({
      studentId: input.studentId,
      lessonId: input.lessonId,
      status: nextStatus,
      lastViewedAt: now,
      completedAt: nextCompletedAt,
    })
    .onConflictDoUpdate({
      target: [lessonProgress.studentId, lessonProgress.lessonId],
      set: {
        status: nextStatus,
        lastViewedAt: now,
        completedAt: nextCompletedAt,
      },
    });

  return {
    lesson_id: input.lessonId,
    status: nextStatus,
    last_viewed_at: now.toISOString(),
    completed_at: nextCompletedAt ? nextCompletedAt.toISOString() : null,
  };
}

export async function findLastViewedPublishedLesson(studentId: string) {
  const rows = await db
    .select({
      lessonId: lessons.id,
      slug: lessons.slug,
      title: lessons.title,
      estimatedMinutes: lessons.estimatedMinutes,
      lessonKind: lessons.lessonKind,
      chapterTitle: chapters.title,
      chapterSymbol: chapters.symbol,
      chapterOrderIndex: chapters.orderIndex,
      gradeId: chapters.gradeId,
      status: lessonProgress.status,
      lastViewedAt: lessonProgress.lastViewedAt,
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(
        eq(lessonProgress.studentId, studentId),
        eq(lessons.isPublished, true),
        eq(chapters.isPublished, true),
      ),
    )
    .orderBy(desc(lessonProgress.lastViewedAt))
    .limit(1);

  return rows[0] ?? null;
}

export async function listStudentRecentExamAttempts(studentId: string, limit = 5) {
  return db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      examTitle: exams.title,
      gradeId: exams.gradeId,
      category: exams.category,
      status: examAttempts.status,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      correctCount: examAttempts.correctCount,
      draftAnswersJson: examAttempts.draftAnswersJson,
      expiresAt: examAttempts.expiresAt,
      startedAt: examAttempts.startedAt,
      submittedAt: examAttempts.submittedAt,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(eq(examAttempts.studentId, studentId))
    .orderBy(desc(examAttempts.startedAt))
    .limit(limit);
}

export async function countPublishedExamsByGrade(gradeId: number): Promise<number> {
  const rows = await db
    .select({ id: exams.id })
    .from(exams)
    .where(and(eq(exams.gradeId, gradeId), eq(exams.isPublished, true)));
  return rows.length;
}

export async function findPublishedEndQuizForLesson(lessonId: string) {
  const rows = await db
    .select({
      examId: exams.id,
      title: exams.title,
      durationMinutes: exams.durationMinutes,
      examGradeId: exams.gradeId,
      examCategory: exams.category,
      examInstructorId: exams.instructorId,
      lessonInstructorId: lessons.instructorId,
      linkInstructorId: lessonQuizzes.instructorId,
      chapterGradeId: chapters.gradeId,
    })
    .from(lessonQuizzes)
    .innerJoin(lessons, eq(lessonQuizzes.lessonId, lessons.id))
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .innerJoin(exams, eq(lessonQuizzes.examId, exams.id))
    .where(and(eq(lessonQuizzes.lessonId, lessonId), eq(exams.isPublished, true)))
    .limit(1);

  const quiz = rows[0];
  if (!quiz) return null;

  // Revalidate all lesson-end quiz invariants on read so stale/edited/republished links are hidden
  if (
    quiz.examCategory !== 'practice' ||
    quiz.examGradeId !== quiz.chapterGradeId ||
    !quiz.examInstructorId ||
    !quiz.lessonInstructorId ||
    quiz.linkInstructorId !== quiz.examInstructorId ||
    quiz.linkInstructorId !== quiz.lessonInstructorId
  ) {
    return null;
  }

  const qCountRows = await db
    .select({ value: count() })
    .from(examQuestions)
    .where(eq(examQuestions.examId, quiz.examId));
  const questionCount = Number(qCountRows[0]?.value ?? 0);
  if (questionCount < 3 || questionCount > 5) return null;

  return {
    examId: quiz.examId,
    title: quiz.title,
    durationMinutes: quiz.durationMinutes,
    questionCount,
  };
}

export async function findStudentLatestAttemptForExam(studentId: string, examId: string) {
  const rows = await db
    .select({
      attemptId: examAttempts.id,
      status: examAttempts.status,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      submittedAt: examAttempts.submittedAt,
    })
    .from(examAttempts)
    .where(and(eq(examAttempts.studentId, studentId), eq(examAttempts.examId, examId)))
    .orderBy(desc(examAttempts.startedAt), desc(sql`rowid`))
    .limit(1);

  return rows[0] ?? null;
}
