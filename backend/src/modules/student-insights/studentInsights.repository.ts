import { and, asc, eq, inArray, isNotNull } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  chapters,
  examAttempts,
  exams,
  lessons,
  PUBLIC_QUESTION_COLUMNS,
  questions,
} from '../../db/schema.js';

// STRICT PUBLIC PROJECTION: never selects answerKeyJson or explanationMd,
// and ONLY includes submitted attempts belonging to the authenticated student.
export async function listSubmittedGradedAnswersForStudent(studentId: string, grade?: number) {
  const conditions = [
    eq(examAttempts.studentId, studentId),
    eq(examAttempts.status, 'submitted'),
    isNotNull(attemptAnswers.isCorrect),
  ];

  if (grade !== undefined) {
    conditions.push(eq(questions.gradeId, grade));
  }

  return db
    .select({
      attemptId: examAttempts.id,
      examId: examAttempts.examId,
      questionId: PUBLIC_QUESTION_COLUMNS.id,
      gradeId: PUBLIC_QUESTION_COLUMNS.gradeId,
      chapterId: PUBLIC_QUESTION_COLUMNS.chapterId,
      difficulty: PUBLIC_QUESTION_COLUMNS.difficulty,
      tags: PUBLIC_QUESTION_COLUMNS.tags,
      chapterTitle: chapters.title,
      isCorrect: attemptAnswers.isCorrect,
    })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .leftJoin(chapters, eq(questions.chapterId, chapters.id))
    .where(and(...conditions));
}

export async function listSubmittedAttemptsForStudent(studentId: string, grade?: number) {
  const conditions = [
    eq(examAttempts.studentId, studentId),
    eq(examAttempts.status, 'submitted'),
  ];

  if (grade !== undefined) {
    conditions.push(eq(exams.gradeId, grade));
  }

  return db
    .select({
      attemptId: examAttempts.id,
      examId: examAttempts.examId,
      examTitle: exams.title,
      gradeId: exams.gradeId,
      category: exams.category,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      startedAt: examAttempts.startedAt,
      submittedAt: examAttempts.submittedAt,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(and(...conditions))
    .orderBy(asc(examAttempts.submittedAt), asc(examAttempts.startedAt), asc(examAttempts.id));
}

// ONLY published lessons inside published chapters
export async function listPublishedLessonsByGrades(gradeIds: number[]) {
  if (gradeIds.length === 0) return [];

  return db
    .select({
      id: lessons.id,
      title: lessons.title,
      slug: lessons.slug,
      chapterId: lessons.chapterId,
      orderIndex: lessons.orderIndex,
      gradeId: chapters.gradeId,
      chapterTitle: chapters.title,
      chapterOrderIndex: chapters.orderIndex,
    })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(
        eq(lessons.isPublished, true),
        eq(chapters.isPublished, true),
        inArray(chapters.gradeId, gradeIds),
      ),
    )
    .orderBy(asc(chapters.orderIndex), asc(lessons.orderIndex), asc(lessons.title));
}

// ONLY published exams
export async function listPublishedExamsByGrades(gradeIds: number[]) {
  if (gradeIds.length === 0) return [];

  return db
    .select({
      id: exams.id,
      title: exams.title,
      gradeId: exams.gradeId,
      chapterId: exams.chapterId,
      category: exams.category,
    })
    .from(exams)
    .where(and(eq(exams.isPublished, true), inArray(exams.gradeId, gradeIds)))
    .orderBy(asc(exams.title));
}
