import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  examAttempts,
  exams,
  lessonProgress,
  lessons,
  mistakeReviews,
  questions,
  studentLabResults,
} from '../../db/schema.js';

export interface StudentAchievementActivitySnapshot {
  completedLessons: number;
  completedExams: number;
  resolvedMistakes: number;
  completedLabSimulations: number;
  totalSubmittedAttempts: number;
}

export async function countDistinctCompletedLessonsForStudent(studentId: string): Promise<number> {
  const rows = await db
    .selectDistinct({
      lessonId: lessonProgress.lessonId,
    })
    .from(lessonProgress)
    .innerJoin(lessons, eq(lessonProgress.lessonId, lessons.id))
    .where(and(eq(lessonProgress.studentId, studentId), eq(lessonProgress.status, 'completed')));

  return rows.length;
}

export async function getSubmittedExamStatsForStudent(
  studentId: string,
): Promise<{ completedExams: number; totalSubmittedAttempts: number }> {
  const rows = await db
    .select({
      attemptId: examAttempts.id,
      examId: examAttempts.examId,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(and(eq(examAttempts.studentId, studentId), eq(examAttempts.status, 'submitted')));

  const distinctExamIds = new Set<string>();
  for (const row of rows) {
    distinctExamIds.add(row.examId);
  }

  return {
    completedExams: distinctExamIds.size,
    totalSubmittedAttempts: rows.length,
  };
}

/**
 * Counts currently resolved mistakes with exact parity to student-mistakes:
 * - Only considers questions where the student actually has a submitted wrong/partial/skipped answer
 *   (`exam_attempts.status = 'submitted'` and `attempt_answers.is_correct = false`).
 * - A question counts as resolved iff `mistake_reviews.is_resolved = true`, `resolved_at` is set,
 *   and `resolved_at >= latestWrongAt` (a later submitted wrong answer reopens it and removes XP).
 */
export async function countCurrentlyResolvedMistakesForStudent(
  studentId: string,
): Promise<number> {
  const rows = await db
    .select({
      questionId: questions.id,
      attemptSubmittedAt: examAttempts.submittedAt,
      attemptStartedAt: examAttempts.startedAt,
      reviewIsResolved: mistakeReviews.isResolved,
      reviewResolvedAt: mistakeReviews.resolvedAt,
    })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .leftJoin(
      mistakeReviews,
      and(
        eq(mistakeReviews.studentId, studentId),
        eq(mistakeReviews.questionId, questions.id),
      ),
    )
    .where(
      and(
        eq(examAttempts.studentId, studentId),
        eq(examAttempts.status, 'submitted'),
        eq(attemptAnswers.isCorrect, false),
      ),
    );

  const byQuestion = new Map<
    string,
    {
      latestWrongAt: Date;
      reviewIsResolved: boolean;
      reviewResolvedAt: Date | null;
    }
  >();

  for (const row of rows) {
    const wrongAt = row.attemptSubmittedAt ?? row.attemptStartedAt;
    const existing = byQuestion.get(row.questionId);
    if (!existing) {
      byQuestion.set(row.questionId, {
        latestWrongAt: wrongAt,
        reviewIsResolved: Boolean(row.reviewIsResolved),
        reviewResolvedAt: row.reviewResolvedAt ?? null,
      });
    } else if (wrongAt.getTime() >= existing.latestWrongAt.getTime()) {
      existing.latestWrongAt = wrongAt;
    }
  }

  let resolvedCount = 0;
  for (const entry of byQuestion.values()) {
    if (
      entry.reviewIsResolved &&
      entry.reviewResolvedAt &&
      entry.reviewResolvedAt.getTime() >= entry.latestWrongAt.getTime()
    ) {
      resolvedCount += 1;
    }
  }

  return resolvedCount;
}

export async function countDistinctSavedLabSimulationsForStudent(
  studentId: string,
): Promise<number> {
  const rows = await db
    .selectDistinct({
      simulationId: studentLabResults.simulationId,
    })
    .from(studentLabResults)
    .where(eq(studentLabResults.studentId, studentId));

  return rows.length;
}

export async function getStudentAchievementActivitySnapshot(
  studentId: string,
): Promise<StudentAchievementActivitySnapshot> {
  const [completedLessons, examStats, resolvedMistakes, completedLabSimulations] =
    await Promise.all([
      countDistinctCompletedLessonsForStudent(studentId),
      getSubmittedExamStatsForStudent(studentId),
      countCurrentlyResolvedMistakesForStudent(studentId),
      countDistinctSavedLabSimulationsForStudent(studentId),
    ]);

  return {
    completedLessons,
    completedExams: examStats.completedExams,
    resolvedMistakes,
    completedLabSimulations,
    totalSubmittedAttempts: examStats.totalSubmittedAttempts,
  };
}
