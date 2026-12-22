import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  examAttempts,
  examQuestions,
  exams,
  PUBLIC_QUESTION_COLUMNS,
  questions,
  type ExamCategory,
  type QuestionType,
} from '../../db/schema.js';

export async function listPublishedExams(filters: { gradeId?: number; category?: ExamCategory }) {
  const conditions = [eq(exams.isPublished, true)];
  if (filters.gradeId !== undefined) conditions.push(eq(exams.gradeId, filters.gradeId));
  if (filters.category !== undefined) conditions.push(eq(exams.category, filters.category));

  return db
    .select({
      id: exams.id,
      gradeId: exams.gradeId,
      chapterId: exams.chapterId,
      category: exams.category,
      title: exams.title,
      durationMinutes: exams.durationMinutes,
      totalPoints: exams.totalPoints,
      shuffleQuestions: exams.shuffleQuestions,
    })
    .from(exams)
    .where(and(...conditions));
}

export async function countQuestionsByExamIds(examIds: string[]) {
  if (examIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ examId: examQuestions.examId })
    .from(examQuestions)
    .where(inArray(examQuestions.examId, examIds));

  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.examId, (counts.get(row.examId) ?? 0) + 1);
  }
  return counts;
}

export async function listStudentAttemptsForExams(studentId: string, examIds: string[]) {
  if (examIds.length === 0) return [];
  return db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      studentId: examAttempts.studentId,
      status: examAttempts.status,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      correctCount: examAttempts.correctCount,
      draftAnswersJson: examAttempts.draftAnswersJson,
      isOvertime: examAttempts.isOvertime,
      startedAt: examAttempts.startedAt,
      expiresAt: examAttempts.expiresAt,
      submittedAt: examAttempts.submittedAt,
    })
    .from(examAttempts)
    .where(and(eq(examAttempts.studentId, studentId), inArray(examAttempts.examId, examIds)))
    .orderBy(desc(examAttempts.startedAt));
}

export async function listStudentAttemptHistory(studentId: string, limit = 50) {
  return db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      studentId: examAttempts.studentId,
      status: examAttempts.status,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      correctCount: examAttempts.correctCount,
      draftAnswersJson: examAttempts.draftAnswersJson,
      isOvertime: examAttempts.isOvertime,
      startedAt: examAttempts.startedAt,
      expiresAt: examAttempts.expiresAt,
      submittedAt: examAttempts.submittedAt,
      examTitle: exams.title,
      examGradeId: exams.gradeId,
      examCategory: exams.category,
      examDurationMinutes: exams.durationMinutes,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(eq(examAttempts.studentId, studentId))
    .orderBy(desc(examAttempts.startedAt))
    .limit(limit);
}

export async function findPublishedExamById(examId: string) {
  const rows = await db
    .select({
      id: exams.id,
      gradeId: exams.gradeId,
      chapterId: exams.chapterId,
      category: exams.category,
      title: exams.title,
      durationMinutes: exams.durationMinutes,
      totalPoints: exams.totalPoints,
      shuffleQuestions: exams.shuffleQuestions,
    })
    .from(exams)
    .where(and(eq(exams.id, examId), eq(exams.isPublished, true)))
    .limit(1);

  return rows[0] ?? null;
}

// STRICT PUBLIC PROJECTION: never selects answerKeyJson or explanationMd
export async function listPublicQuestionsForExam(examId: string) {
  return db
    .select({
      ...PUBLIC_QUESTION_COLUMNS,
      orderIndex: examQuestions.orderIndex,
      points: examQuestions.points,
    })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.orderIndex));
}

// SERVER-ONLY GRADING PROJECTION: used exclusively inside submit, lazy finalization & post-submission result
export async function listGradingQuestionsForExam(examId: string) {
  return db
    .select({
      id: questions.id,
      type: questions.type,
      difficulty: questions.difficulty,
      contentJson: questions.contentJson,
      answerKeyJson: questions.answerKeyJson,
      explanationMd: questions.explanationMd,
      orderIndex: examQuestions.orderIndex,
      points: examQuestions.points,
    })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .where(eq(examQuestions.examId, examId))
    .orderBy(asc(examQuestions.orderIndex));
}

export async function findLatestInProgressAttemptForExam(studentId: string, examId: string) {
  const rows = await db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      studentId: examAttempts.studentId,
      studentName: examAttempts.studentName,
      status: examAttempts.status,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      correctCount: examAttempts.correctCount,
      draftAnswersJson: examAttempts.draftAnswersJson,
      isOvertime: examAttempts.isOvertime,
      startedAt: examAttempts.startedAt,
      expiresAt: examAttempts.expiresAt,
      submittedAt: examAttempts.submittedAt,
      examTitle: exams.title,
      examGradeId: exams.gradeId,
      examCategory: exams.category,
      examDurationMinutes: exams.durationMinutes,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(
      and(
        eq(examAttempts.studentId, studentId),
        eq(examAttempts.examId, examId),
        eq(examAttempts.status, 'in_progress'),
      ),
    )
    .orderBy(desc(examAttempts.startedAt))
    .limit(1);

  return rows[0] ?? null;
}

export interface GradingQuestionRow {
  id: string;
  type: QuestionType;
  difficulty: string;
  contentJson: Record<string, unknown>;
  answerKeyJson: Record<string, unknown>;
  explanationMd: string | null;
  orderIndex: number;
  points: number;
}

export function startOrReuseExamAttemptAtomic(input: {
  examId: string;
  examCategory: ExamCategory;
  durationMinutes: number;
  studentId: string;
  studentName: string;
  maxScore: number;
  now: Date;
  gradeExpired: (
    gradingQuestions: GradingQuestionRow[],
    draftAnswersJson: Record<string, unknown> | null,
  ) => {
    score: number;
    correctCount: number;
    answers: Array<{
      questionId: string;
      submittedAnswerJson: Record<string, unknown>;
      isCorrect: boolean | null;
      earnedPoints: number;
    }>;
  };
}) {
  return db.transaction(
    (tx) => {
      const existing = tx
        .select({
          id: examAttempts.id,
          examId: examAttempts.examId,
          studentId: examAttempts.studentId,
          status: examAttempts.status,
          maxScore: examAttempts.maxScore,
          draftAnswersJson: examAttempts.draftAnswersJson,
          isOvertime: examAttempts.isOvertime,
          startedAt: examAttempts.startedAt,
          expiresAt: examAttempts.expiresAt,
        })
        .from(examAttempts)
        .where(
          and(
            eq(examAttempts.studentId, input.studentId),
            eq(examAttempts.examId, input.examId),
            eq(examAttempts.status, 'in_progress'),
          ),
        )
        .orderBy(desc(examAttempts.startedAt))
        .limit(1)
        .get();

      if (existing) {
        const isExpiredTimed =
          input.examCategory !== 'practice' &&
          input.now.getTime() > existing.expiresAt.getTime();

        if (!isExpiredTimed) {
          return { reused: true as const, attempt: existing };
        }

        // Atomically finalize the expired timed attempt inside the same immediate transaction
        const gradingQuestions = tx
          .select({
            id: questions.id,
            type: questions.type,
            difficulty: questions.difficulty,
            contentJson: questions.contentJson,
            answerKeyJson: questions.answerKeyJson,
            explanationMd: questions.explanationMd,
            orderIndex: examQuestions.orderIndex,
            points: examQuestions.points,
          })
          .from(examQuestions)
          .innerJoin(questions, eq(examQuestions.questionId, questions.id))
          .where(eq(examQuestions.examId, input.examId))
          .orderBy(asc(examQuestions.orderIndex))
          .all();

        const graded = input.gradeExpired(gradingQuestions, existing.draftAnswersJson);

        const finalized = tx
          .update(examAttempts)
          .set({
            status: 'submitted',
            score: graded.score,
            correctCount: graded.correctCount,
            isOvertime: true,
            submittedAt: existing.expiresAt,
          })
          .where(and(eq(examAttempts.id, existing.id), eq(examAttempts.status, 'in_progress')))
          .returning({ id: examAttempts.id })
          .all();

        if (finalized.length > 0) {
          for (const ans of graded.answers) {
            tx.insert(attemptAnswers)
              .values({
                attemptId: existing.id,
                questionId: ans.questionId,
                submittedAnswerJson: ans.submittedAnswerJson,
                isCorrect: ans.isCorrect,
                earnedPoints: ans.earnedPoints,
              })
              .onConflictDoUpdate({
                target: [attemptAnswers.attemptId, attemptAnswers.questionId],
                set: {
                  submittedAnswerJson: ans.submittedAnswerJson,
                  isCorrect: ans.isCorrect,
                  earnedPoints: ans.earnedPoints,
                },
              })
              .run();
          }
        }
      }

      const expiresAt = new Date(input.now.getTime() + input.durationMinutes * 60 * 1000);
      const created = tx
        .insert(examAttempts)
        .values({
          examId: input.examId,
          studentId: input.studentId,
          studentName: input.studentName,
          status: 'in_progress',
          maxScore: input.maxScore,
          correctCount: 0,
          draftAnswersJson: {},
          isOvertime: false,
          startedAt: input.now,
          expiresAt,
        })
        .returning({
          id: examAttempts.id,
          examId: examAttempts.examId,
          studentId: examAttempts.studentId,
          status: examAttempts.status,
          maxScore: examAttempts.maxScore,
          draftAnswersJson: examAttempts.draftAnswersJson,
          isOvertime: examAttempts.isOvertime,
          startedAt: examAttempts.startedAt,
          expiresAt: examAttempts.expiresAt,
        })
        .get();

      if (!created) {
        throw new Error('Failed to create exam attempt record');
      }

      return { reused: false as const, attempt: created };
    },
    { behavior: 'immediate' },
  );
}

export async function findAttemptWithExamById(attemptId: string) {
  const rows = await db
    .select({
      id: examAttempts.id,
      examId: examAttempts.examId,
      studentId: examAttempts.studentId,
      studentName: examAttempts.studentName,
      status: examAttempts.status,
      score: examAttempts.score,
      maxScore: examAttempts.maxScore,
      correctCount: examAttempts.correctCount,
      draftAnswersJson: examAttempts.draftAnswersJson,
      isOvertime: examAttempts.isOvertime,
      startedAt: examAttempts.startedAt,
      expiresAt: examAttempts.expiresAt,
      submittedAt: examAttempts.submittedAt,
      examTitle: exams.title,
      examGradeId: exams.gradeId,
      examCategory: exams.category,
      examDurationMinutes: exams.durationMinutes,
    })
    .from(examAttempts)
    .innerJoin(exams, eq(examAttempts.examId, exams.id))
    .where(eq(examAttempts.id, attemptId))
    .limit(1);

  return rows[0] ?? null;
}

export async function updateAttemptDraftAnswers(
  attemptId: string,
  draftAnswers: Record<string, unknown>,
): Promise<boolean> {
  const updated = db
    .update(examAttempts)
    .set({ draftAnswersJson: draftAnswers })
    .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.status, 'in_progress')))
    .returning({ id: examAttempts.id })
    .all();

  return updated.length > 0;
}

export async function saveSubmissionAndMarkSubmitted(input: {
  attemptId: string;
  score: number;
  correctCount: number;
  isOvertime: boolean;
  submittedAt: Date;
  answers: Array<{
    questionId: string;
    submittedAnswerJson: Record<string, unknown>;
    isCorrect: boolean | null;
    earnedPoints: number;
  }>;
}): Promise<boolean> {
  // Atomic status transition: only succeeds if still 'in_progress'
  return db.transaction(
    (tx) => {
      const updated = tx
        .update(examAttempts)
        .set({
          status: 'submitted',
          score: input.score,
          correctCount: input.correctCount,
          isOvertime: input.isOvertime,
          submittedAt: input.submittedAt,
        })
        .where(and(eq(examAttempts.id, input.attemptId), eq(examAttempts.status, 'in_progress')))
        .returning({ id: examAttempts.id })
        .all();

      if (updated.length === 0) {
        return false;
      }

      for (const ans of input.answers) {
        tx.insert(attemptAnswers)
          .values({
            attemptId: input.attemptId,
            questionId: ans.questionId,
            submittedAnswerJson: ans.submittedAnswerJson,
            isCorrect: ans.isCorrect,
            earnedPoints: ans.earnedPoints,
          })
          .onConflictDoUpdate({
            target: [attemptAnswers.attemptId, attemptAnswers.questionId],
            set: {
              submittedAnswerJson: ans.submittedAnswerJson,
              isCorrect: ans.isCorrect,
              earnedPoints: ans.earnedPoints,
            },
          })
          .run();
      }

      return true;
    },
    { behavior: 'immediate' },
  );
}

export async function listAttemptAnswers(attemptId: string) {
  return db
    .select({
      questionId: attemptAnswers.questionId,
      submittedAnswerJson: attemptAnswers.submittedAnswerJson,
      isCorrect: attemptAnswers.isCorrect,
      earnedPoints: attemptAnswers.earnedPoints,
    })
    .from(attemptAnswers)
    .where(eq(attemptAnswers.attemptId, attemptId));
}
