import { and, asc, eq, gt, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  chapters,
  examAttempts,
  examQuestions,
  exams,
  mistakeReviews,
  PUBLIC_QUESTION_COLUMNS,
  questions,
} from '../../db/schema.js';

// STRICT PUBLIC PROJECTION: never selects answerKeyJson or explanationMd
export async function listSubmittedWrongAnswersForStudent(studentId: string) {
  return db
    .select({
      attemptId: examAttempts.id,
      examId: examAttempts.examId,
      examTitle: exams.title,
      attemptSubmittedAt: examAttempts.submittedAt,
      attemptStartedAt: examAttempts.startedAt,
      submittedAnswerJson: attemptAnswers.submittedAnswerJson,
      earnedPoints: attemptAnswers.earnedPoints,
      questionId: PUBLIC_QUESTION_COLUMNS.id,
      gradeId: PUBLIC_QUESTION_COLUMNS.gradeId,
      chapterId: PUBLIC_QUESTION_COLUMNS.chapterId,
      lessonId: PUBLIC_QUESTION_COLUMNS.lessonId,
      type: PUBLIC_QUESTION_COLUMNS.type,
      difficulty: PUBLIC_QUESTION_COLUMNS.difficulty,
      contentJson: PUBLIC_QUESTION_COLUMNS.contentJson,
      tags: PUBLIC_QUESTION_COLUMNS.tags,
      chapterTitle: chapters.title,
      reviewIsResolved: mistakeReviews.isResolved,
      reviewResolvedAt: mistakeReviews.resolvedAt,
      reviewLastReviewedAt: mistakeReviews.lastReviewedAt,
      reviewRetryCount: mistakeReviews.retryCount,
      reviewCorrectRetryCount: mistakeReviews.correctRetryCount,
      reviewLastRetryIsCorrect: mistakeReviews.lastRetryIsCorrect,
      reviewLastRetryValueJson: mistakeReviews.lastRetryValueJson,
    })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .leftJoin(chapters, eq(questions.chapterId, chapters.id))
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
    )
    .orderBy(asc(examAttempts.submittedAt), asc(examAttempts.startedAt));
}

export async function listActiveAttemptQuestionIds(
  studentId: string,
  now: Date,
): Promise<Set<string>> {
  const rows = await db
    .select({
      questionId: examQuestions.questionId,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(examQuestions, eq(examQuestions.examId, exams.id))
    .where(
      and(
        eq(examAttempts.studentId, studentId),
        eq(examAttempts.status, 'in_progress'),
        or(eq(exams.category, 'practice'), gt(examAttempts.expiresAt, now)),
      ),
    );

  return new Set(rows.map((r) => r.questionId));
}

export async function hasActiveAttemptContainingQuestion(
  studentId: string,
  questionId: string,
  now: Date,
): Promise<boolean> {
  const rows = await db
    .select({
      attemptId: examAttempts.id,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(examQuestions, eq(examQuestions.examId, exams.id))
    .where(
      and(
        eq(examAttempts.studentId, studentId),
        eq(examAttempts.status, 'in_progress'),
        eq(examQuestions.questionId, questionId),
        or(eq(exams.category, 'practice'), gt(examAttempts.expiresAt, now)),
      ),
    )
    .limit(1);

  return rows.length > 0;
}

export async function findStudentMistakeGradingRecord(studentId: string, questionId: string) {
  const rows = await db
    .select({
      questionId: questions.id,
      type: questions.type,
      answerKeyJson: questions.answerKeyJson,
      explanationMd: questions.explanationMd,
      attemptSubmittedAt: examAttempts.submittedAt,
      attemptStartedAt: examAttempts.startedAt,
    })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .where(
      and(
        eq(examAttempts.studentId, studentId),
        eq(examAttempts.status, 'submitted'),
        eq(attemptAnswers.isCorrect, false),
        eq(attemptAnswers.questionId, questionId),
      ),
    );

  if (rows.length === 0) return null;

  let latestWrongAt = rows[0]!.attemptSubmittedAt ?? rows[0]!.attemptStartedAt;
  for (const row of rows) {
    const candidate = row.attemptSubmittedAt ?? row.attemptStartedAt;
    if (candidate.getTime() >= latestWrongAt.getTime()) {
      latestWrongAt = candidate;
    }
  }

  return {
    questionId: rows[0]!.questionId,
    type: rows[0]!.type,
    answerKeyJson: rows[0]!.answerKeyJson,
    explanationMd: rows[0]!.explanationMd,
    latestWrongAt,
  };
}

export async function hasSubmittedMistakeForQuestion(
  studentId: string,
  questionId: string,
): Promise<boolean> {
  const rows = await db
    .select({ questionId: attemptAnswers.questionId })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .where(
      and(
        eq(examAttempts.studentId, studentId),
        eq(examAttempts.status, 'submitted'),
        eq(attemptAnswers.isCorrect, false),
        eq(attemptAnswers.questionId, questionId),
      ),
    )
    .limit(1);

  return rows.length > 0;
}

export function upsertMistakeResolvedStatus(input: {
  studentId: string;
  questionId: string;
  isResolved: boolean;
  now: Date;
}) {
  const resolvedAt = input.isResolved ? input.now : null;

  return db.transaction(
    (tx) => {
      tx.insert(mistakeReviews)
        .values({
          studentId: input.studentId,
          questionId: input.questionId,
          isResolved: input.isResolved,
          resolvedAt,
          lastReviewedAt: input.now,
          retryCount: 0,
          correctRetryCount: 0,
        })
        .onConflictDoUpdate({
          target: [mistakeReviews.studentId, mistakeReviews.questionId],
          set: {
            isResolved: input.isResolved,
            resolvedAt,
            lastReviewedAt: input.now,
          },
        })
        .run();

      const row = tx
        .select({
          studentId: mistakeReviews.studentId,
          questionId: mistakeReviews.questionId,
          isResolved: mistakeReviews.isResolved,
          resolvedAt: mistakeReviews.resolvedAt,
          lastReviewedAt: mistakeReviews.lastReviewedAt,
          retryCount: mistakeReviews.retryCount,
          correctRetryCount: mistakeReviews.correctRetryCount,
          lastRetryIsCorrect: mistakeReviews.lastRetryIsCorrect,
        })
        .from(mistakeReviews)
        .where(
          and(
            eq(mistakeReviews.studentId, input.studentId),
            eq(mistakeReviews.questionId, input.questionId),
          ),
        )
        .limit(1)
        .get();

      if (!row) {
        throw new Error('Failed to persist mistake review status');
      }

      return row;
    },
    { behavior: 'immediate' },
  );
}

export function recordMistakeRetry(input: {
  studentId: string;
  questionId: string;
  isCorrect: boolean;
  submittedValue: unknown;
  now: Date;
}) {
  const correctDelta = input.isCorrect ? 1 : 0;

  return db.transaction(
    (tx) => {
      tx.insert(mistakeReviews)
        .values({
          studentId: input.studentId,
          questionId: input.questionId,
          isResolved: false,
          resolvedAt: null,
          lastReviewedAt: input.now,
          retryCount: 1,
          correctRetryCount: correctDelta,
          lastRetryIsCorrect: input.isCorrect,
          lastRetryValueJson: { value: input.submittedValue },
        })
        .onConflictDoUpdate({
          target: [mistakeReviews.studentId, mistakeReviews.questionId],
          set: {
            retryCount: sql`${mistakeReviews.retryCount} + 1`,
            correctRetryCount: sql`${mistakeReviews.correctRetryCount} + ${correctDelta}`,
            lastRetryIsCorrect: input.isCorrect,
            lastRetryValueJson: { value: input.submittedValue },
            lastReviewedAt: input.now,
          },
        })
        .run();

      const row = tx
        .select({
          studentId: mistakeReviews.studentId,
          questionId: mistakeReviews.questionId,
          isResolved: mistakeReviews.isResolved,
          resolvedAt: mistakeReviews.resolvedAt,
          lastReviewedAt: mistakeReviews.lastReviewedAt,
          retryCount: mistakeReviews.retryCount,
          correctRetryCount: mistakeReviews.correctRetryCount,
          lastRetryIsCorrect: mistakeReviews.lastRetryIsCorrect,
        })
        .from(mistakeReviews)
        .where(
          and(
            eq(mistakeReviews.studentId, input.studentId),
            eq(mistakeReviews.questionId, input.questionId),
          ),
        )
        .limit(1)
        .get();

      if (!row) {
        throw new Error('Failed to record mistake retry');
      }

      return row;
    },
    { behavior: 'immediate' },
  );
}
