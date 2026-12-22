import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  chapters,
  examAttempts,
  exams,
  lessons,
  mistakeReviews,
  questions,
} from '../../db/schema.js';

export async function listStudentInProgressAttempts(studentId: string) {
  return db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      status: examAttempts.status,
      examCategory: exams.category,
      expiresAt: examAttempts.expiresAt,
      draftAnswersJson: examAttempts.draftAnswersJson,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(and(eq(examAttempts.studentId, studentId), eq(examAttempts.status, 'in_progress')));
}

export async function listPublishedLessonsForTutor(gradeId?: number | null) {
  const conditions = [eq(lessons.isPublished, true), eq(chapters.isPublished, true)];
  if (gradeId === 10 || gradeId === 11 || gradeId === 12) {
    conditions.push(eq(chapters.gradeId, gradeId));
  }

  return db
    .select({
      lessonId: lessons.id,
      slug: lessons.slug,
      title: lessons.title,
      summary: lessons.summary,
      contentMd: lessons.contentMd,
      lessonKind: lessons.lessonKind,
      orderIndex: lessons.orderIndex,
      chapterTitle: chapters.title,
      chapterOrderIndex: chapters.orderIndex,
      gradeId: chapters.gradeId,
    })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(and(...conditions))
    .orderBy(asc(chapters.gradeId), asc(chapters.orderIndex), asc(lessons.orderIndex));
}

// STRICT NO-LEAK PROJECTION: never selects questions.answerKeyJson, questions.explanationMd, or questions.contentJson
export async function listStudentSubmittedMistakeTopicRows(
  studentId: string,
  gradeId?: number | null,
) {
  const conditions = [
    eq(examAttempts.studentId, studentId),
    eq(examAttempts.status, 'submitted'),
    eq(attemptAnswers.isCorrect, false),
  ];

  if (gradeId === 10 || gradeId === 11 || gradeId === 12) {
    conditions.push(eq(questions.gradeId, gradeId));
  }

  return db
    .select({
      questionId: questions.id,
      gradeId: questions.gradeId,
      tags: questions.tags,
      chapterTitle: chapters.title,
      attemptSubmittedAt: examAttempts.submittedAt,
      attemptStartedAt: examAttempts.startedAt,
      reviewIsResolved: mistakeReviews.isResolved,
      reviewResolvedAt: mistakeReviews.resolvedAt,
    })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .leftJoin(chapters, eq(questions.chapterId, chapters.id))
    .leftJoin(
      mistakeReviews,
      and(
        eq(mistakeReviews.studentId, studentId),
        eq(mistakeReviews.questionId, questions.id),
      ),
    )
    .where(and(...conditions))
    .orderBy(asc(examAttempts.submittedAt), asc(examAttempts.startedAt));
}
