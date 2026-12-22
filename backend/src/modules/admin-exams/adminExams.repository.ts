import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  chapters,
  examAttempts,
  examQuestions,
  exams,
  gameRoomAnswers,
  gameRooms,
  questionBankItems,
  questions,
  type ExamCategory,
  type QuestionDifficulty,
  type QuestionType,
} from '../../db/schema.js';
import type { AdminExamQuestionInput } from './adminExams.schema.js';

export interface NormalizedQuestionPayload {
  type: 'mcq' | 'true_false_4' | 'short_calc';
  difficulty: QuestionDifficulty;
  points: number;
  topic: string | null;
  bankItemId: string | null;
  contentJson: Record<string, unknown>;
  answerKeyJson: Record<string, unknown>;
  explanationMd: string | null;
}

export function stableJsonStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableJsonStringify(item)).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableJsonStringify(record[key])}`).join(',')}}`;
}

export function normalizeExplanationMd(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function normalizeQuestionInput(q: AdminExamQuestionInput): NormalizedQuestionPayload {
  if (q.type === 'mcq') {
    const contentJson: Record<string, unknown> = {
      prompt_md: q.content_json.prompt_md,
      ...(q.content_json.image_url ? { image_url: q.content_json.image_url } : {}),
      options: q.content_json.options.map((o) => ({
        id: o.id,
        text_md: o.text_md,
      })),
    };
    return {
      type: 'mcq',
      difficulty: q.difficulty,
      points: Number(q.points.toFixed(2)),
      topic: q.topic,
      bankItemId: q.bank_item_id,
      contentJson,
      answerKeyJson: { correct_option: q.answer_key_json.correct_option },
      explanationMd: q.explanation_md,
    };
  }

  if (q.type === 'true_false_4') {
    const order = ['a', 'b', 'c', 'd'];
    const sortedStatements = [...q.content_json.statements].sort(
      (x, y) => order.indexOf(x.id) - order.indexOf(y.id),
    );
    const contentJson: Record<string, unknown> = {
      prompt_md: q.content_json.prompt_md,
      ...(q.content_json.image_url ? { image_url: q.content_json.image_url } : {}),
      statements: sortedStatements.map((s) => ({
        id: s.id,
        text_md: s.text_md,
      })),
    };
    return {
      type: 'true_false_4',
      difficulty: q.difficulty,
      points: Number(q.points.toFixed(2)),
      topic: q.topic,
      bankItemId: q.bank_item_id,
      contentJson,
      answerKeyJson: {
        answers: {
          a: q.answer_key_json.answers.a,
          b: q.answer_key_json.answers.b,
          c: q.answer_key_json.answers.c,
          d: q.answer_key_json.answers.d,
        },
      },
      explanationMd: q.explanation_md,
    };
  }

  const contentJson: Record<string, unknown> = {
    prompt_md: q.content_json.prompt_md,
    ...(q.content_json.image_url ? { image_url: q.content_json.image_url } : {}),
    ...(q.content_json.unit ? { unit: q.content_json.unit } : {}),
  };
  return {
    type: 'short_calc',
    difficulty: q.difficulty,
    points: Number(q.points.toFixed(2)),
    topic: q.topic,
    bankItemId: q.bank_item_id,
    contentJson,
    answerKeyJson: {
      expected_value: q.answer_key_json.expected_value,
      tolerance: q.answer_key_json.tolerance,
    },
    explanationMd: q.explanation_md,
  };
}

type AdminExamTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function resolveVerifiedBankItemId(
  tx: AdminExamTx,
  instructorId: string,
  gradeId: number,
  q: NormalizedQuestionPayload,
): string | null {
  if (!q.bankItemId) return null;

  const bankRow = tx
    .select({
      id: questionBankItems.id,
      gradeId: questionBankItems.gradeId,
      type: questionBankItems.type,
      difficulty: questionBankItems.difficulty,
      contentJson: questionBankItems.contentJson,
      answerKeyJson: questionBankItems.answerKeyJson,
      explanationMd: questionBankItems.explanationMd,
    })
    .from(questionBankItems)
    .where(
      and(
        eq(questionBankItems.id, q.bankItemId),
        eq(questionBankItems.instructorId, instructorId),
      ),
    )
    .get();

  if (!bankRow) return null;
  if (bankRow.gradeId !== gradeId) return null;
  if (bankRow.type !== q.type || bankRow.difficulty !== q.difficulty) return null;
  if (stableJsonStringify(bankRow.contentJson) !== stableJsonStringify(q.contentJson)) return null;
  if (stableJsonStringify(bankRow.answerKeyJson) !== stableJsonStringify(q.answerKeyJson)) {
    return null;
  }
  if (normalizeExplanationMd(bankRow.explanationMd) !== normalizeExplanationMd(q.explanationMd)) {
    return null;
  }

  return bankRow.id;
}

export function listInstructorExams(
  instructorId: string,
  filters: { gradeId?: number; category?: ExamCategory; status: 'all' | 'published' | 'draft' },
) {
  const conditions = [eq(exams.instructorId, instructorId)];
  if (filters.gradeId !== undefined) conditions.push(eq(exams.gradeId, filters.gradeId));
  if (filters.category !== undefined) conditions.push(eq(exams.category, filters.category));
  if (filters.status === 'published') conditions.push(eq(exams.isPublished, true));
  if (filters.status === 'draft') conditions.push(eq(exams.isPublished, false));

  const examRows = db
    .select({
      id: exams.id,
      gradeId: exams.gradeId,
      chapterId: exams.chapterId,
      category: exams.category,
      title: exams.title,
      durationMinutes: exams.durationMinutes,
      totalPoints: exams.totalPoints,
      shuffleQuestions: exams.shuffleQuestions,
      isPublished: exams.isPublished,
    })
    .from(exams)
    .where(and(...conditions))
    .orderBy(asc(exams.gradeId), asc(exams.title))
    .all();

  if (examRows.length === 0) return [];

  const examIds = examRows.map((e) => e.id);

  const qRows = db
    .select({ examId: examQuestions.examId })
    .from(examQuestions)
    .where(inArray(examQuestions.examId, examIds))
    .all();

  const questionCountByExam = new Map<string, number>();
  for (const row of qRows) {
    questionCountByExam.set(row.examId, (questionCountByExam.get(row.examId) ?? 0) + 1);
  }

  const attemptRows = db
    .select({
      examId: examAttempts.examId,
      status: examAttempts.status,
    })
    .from(examAttempts)
    .where(inArray(examAttempts.examId, examIds))
    .all();

  const attemptCountByExam = new Map<string, number>();
  const submittedCountByExam = new Map<string, number>();
  for (const row of attemptRows) {
    attemptCountByExam.set(row.examId, (attemptCountByExam.get(row.examId) ?? 0) + 1);
    if (row.status === 'submitted') {
      submittedCountByExam.set(row.examId, (submittedCountByExam.get(row.examId) ?? 0) + 1);
    }
  }

  return examRows.map((e) => {
    const attemptCount = attemptCountByExam.get(e.id) ?? 0;
    const submittedCount = submittedCountByExam.get(e.id) ?? 0;
    const questionCount = questionCountByExam.get(e.id) ?? 0;
    return {
      ...e,
      questionCount,
      attemptCount,
      submittedCount,
      isLocked: e.isPublished || attemptCount > 0,
    };
  });
}

export function findInstructorExamDetail(instructorId: string, examId: string) {
  const exam = db
    .select({
      id: exams.id,
      gradeId: exams.gradeId,
      chapterId: exams.chapterId,
      category: exams.category,
      title: exams.title,
      durationMinutes: exams.durationMinutes,
      totalPoints: exams.totalPoints,
      shuffleQuestions: exams.shuffleQuestions,
      isPublished: exams.isPublished,
    })
    .from(exams)
    .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
    .get();

  if (!exam) return null;

  const questionRows = db
    .select({
      id: questions.id,
      orderIndex: examQuestions.orderIndex,
      type: questions.type,
      difficulty: questions.difficulty,
      points: examQuestions.points,
      contentJson: questions.contentJson,
      answerKeyJson: questions.answerKeyJson,
      explanationMd: questions.explanationMd,
      tags: questions.tags,
      bankItemId: questions.bankItemId,
    })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .where(eq(examQuestions.examId, exam.id))
    .orderBy(asc(examQuestions.orderIndex))
    .all();

  const attemptRows = db
    .select({ status: examAttempts.status })
    .from(examAttempts)
    .where(eq(examAttempts.examId, exam.id))
    .all();

  const attemptCount = attemptRows.length;
  const submittedCount = attemptRows.filter((a) => a.status === 'submitted').length;

  return {
    ...exam,
    questionCount: questionRows.length,
    attemptCount,
    submittedCount,
    isLocked: exam.isPublished || attemptCount > 0,
    questions: questionRows,
  };
}

export type CreateExamTxResult =
  | { status: 'created'; examId: string }
  | { status: 'invalid_chapter' };

export function createInstructorExamAtomic(
  instructorId: string,
  input: {
    gradeId: number;
    chapterId: string | null;
    category: ExamCategory;
    title: string;
    durationMinutes: number;
    totalPoints: number;
    shuffleQuestions: boolean;
    isPublished: boolean;
    questions: NormalizedQuestionPayload[];
  },
): CreateExamTxResult {
  return db.transaction(
    (tx): CreateExamTxResult => {
      if (input.chapterId) {
        const ch = tx
          .select({ id: chapters.id, instructorId: chapters.instructorId })
          .from(chapters)
          .where(and(eq(chapters.id, input.chapterId), eq(chapters.instructorId, instructorId)))
          .get();
        if (!ch) {
          return { status: 'invalid_chapter' };
        }
      }

      const createdExam = tx
        .insert(exams)
        .values({
          gradeId: input.gradeId,
          chapterId: input.chapterId,
          instructorId,
          category: input.category,
          title: input.title,
          durationMinutes: input.durationMinutes,
          totalPoints: input.totalPoints,
          shuffleQuestions: input.shuffleQuestions,
          isPublished: input.isPublished,
        })
        .returning({ id: exams.id })
        .get();

      if (!createdExam) {
        throw new Error('Failed to create exam record');
      }

      for (let i = 0; i < input.questions.length; i += 1) {
        const q = input.questions[i]!;
        const verifiedBankItemId = resolveVerifiedBankItemId(tx, instructorId, input.gradeId, q);
        const createdQuestion = tx
          .insert(questions)
          .values({
            gradeId: input.gradeId,
            chapterId: input.chapterId,
            instructorId,
            bankItemId: verifiedBankItemId,
            type: q.type,
            difficulty: q.difficulty,
            contentJson: q.contentJson,
            answerKeyJson: q.answerKeyJson,
            explanationMd: q.explanationMd,
            tags: q.topic ? [q.topic] : null,
            isPublished: input.isPublished,
          })
          .returning({ id: questions.id })
          .get();

        if (!createdQuestion) {
          throw new Error('Failed to create question record');
        }

        tx.insert(examQuestions)
          .values({
            examId: createdExam.id,
            questionId: createdQuestion.id,
            orderIndex: i + 1,
            points: q.points,
          })
          .run();
      }

      return { status: 'created', examId: createdExam.id };
    },
    { behavior: 'immediate' },
  );
}

export type UpdateExamTxResult =
  | { status: 'updated'; examId: string }
  | { status: 'not_found' }
  | { status: 'locked' }
  | { status: 'invalid_chapter' };

export function updateInstructorExamAtomic(
  instructorId: string,
  examId: string,
  input: {
    gradeId: number;
    chapterId: string | null;
    category: ExamCategory;
    title: string;
    durationMinutes: number;
    totalPoints: number;
    shuffleQuestions: boolean;
    isPublished: boolean;
    questions: NormalizedQuestionPayload[];
  },
): UpdateExamTxResult {
  return db.transaction(
    (tx): UpdateExamTxResult => {
      const existing = tx
        .select({
          id: exams.id,
          isPublished: exams.isPublished,
        })
        .from(exams)
        .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
        .get();

      if (!existing) {
        return { status: 'not_found' };
      }

      const attemptCount =
        tx
          .select({ value: count() })
          .from(examAttempts)
          .where(eq(examAttempts.examId, examId))
          .get()?.value ?? 0;

      if (existing.isPublished || attemptCount > 0) {
        return { status: 'locked' };
      }

      if (input.chapterId) {
        const ch = tx
          .select({ id: chapters.id })
          .from(chapters)
          .where(and(eq(chapters.id, input.chapterId), eq(chapters.instructorId, instructorId)))
          .get();
        if (!ch) {
          return { status: 'invalid_chapter' };
        }
      }

      const oldLinks = tx
        .select({ questionId: examQuestions.questionId })
        .from(examQuestions)
        .where(eq(examQuestions.examId, examId))
        .all();
      const oldQuestionIds = oldLinks.map((l) => l.questionId);

      // Remove old exam-question links and insert brand-new questions (never mutate existing rows)
      tx.delete(examQuestions).where(eq(examQuestions.examId, examId)).run();

      for (let i = 0; i < input.questions.length; i += 1) {
        const q = input.questions[i]!;
        const verifiedBankItemId = resolveVerifiedBankItemId(tx, instructorId, input.gradeId, q);
        const createdQuestion = tx
          .insert(questions)
          .values({
            gradeId: input.gradeId,
            chapterId: input.chapterId,
            instructorId,
            bankItemId: verifiedBankItemId,
            type: q.type,
            difficulty: q.difficulty,
            contentJson: q.contentJson,
            answerKeyJson: q.answerKeyJson,
            explanationMd: q.explanationMd,
            tags: q.topic ? [q.topic] : null,
            isPublished: input.isPublished,
          })
          .returning({ id: questions.id })
          .get();

        if (!createdQuestion) {
          throw new Error('Failed to create question record');
        }

        tx.insert(examQuestions)
          .values({
            examId,
            questionId: createdQuestion.id,
            orderIndex: i + 1,
            points: q.points,
          })
          .run();
      }

      tx.update(exams)
        .set({
          gradeId: input.gradeId,
          chapterId: input.chapterId,
          category: input.category,
          title: input.title,
          durationMinutes: input.durationMinutes,
          totalPoints: input.totalPoints,
          shuffleQuestions: input.shuffleQuestions,
          isPublished: input.isPublished,
        })
        .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
        .run();

      // Safely clean up orphaned draft questions not referenced by any exam, attempt, game room, or game answer
      if (oldQuestionIds.length > 0) {
        const roomRows = tx
          .select({ questionIdsJson: gameRooms.questionIdsJson })
          .from(gameRooms)
          .all();
        const referencedByGameRooms = new Set<string>();
        for (const room of roomRows) {
          if (Array.isArray(room.questionIdsJson)) {
            for (const qId of room.questionIdsJson) {
              if (typeof qId === 'string') referencedByGameRooms.add(qId);
            }
          }
        }

        for (const oldQId of oldQuestionIds) {
          if (referencedByGameRooms.has(oldQId)) continue;

          const usedInExam =
            tx
              .select({ value: count() })
              .from(examQuestions)
              .where(eq(examQuestions.questionId, oldQId))
              .get()?.value ?? 0;
          if (usedInExam > 0) continue;

          const usedInAttempt =
            tx
              .select({ value: count() })
              .from(attemptAnswers)
              .where(eq(attemptAnswers.questionId, oldQId))
              .get()?.value ?? 0;
          if (usedInAttempt > 0) continue;

          const usedInGameAnswer =
            tx
              .select({ value: count() })
              .from(gameRoomAnswers)
              .where(eq(gameRoomAnswers.questionId, oldQId))
              .get()?.value ?? 0;
          if (usedInGameAnswer > 0) continue;

          tx.delete(questions)
            .where(and(eq(questions.id, oldQId), eq(questions.instructorId, instructorId)))
            .run();
        }
      }

      return { status: 'updated', examId };
    },
    { behavior: 'immediate' },
  );
}

export function duplicateInstructorExamAtomic(instructorId: string, examId: string): string | null {
  return db.transaction(
    (tx) => {
      const source = tx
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
        .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
        .get();

      if (!source) return null;

      const sourceQuestions = tx
        .select({
          gradeId: questions.gradeId,
          chapterId: questions.chapterId,
          bankItemId: questions.bankItemId,
          type: questions.type,
          difficulty: questions.difficulty,
          contentJson: questions.contentJson,
          answerKeyJson: questions.answerKeyJson,
          explanationMd: questions.explanationMd,
          tags: questions.tags,
          orderIndex: examQuestions.orderIndex,
          points: examQuestions.points,
        })
        .from(examQuestions)
        .innerJoin(questions, eq(examQuestions.questionId, questions.id))
        .where(eq(examQuestions.examId, source.id))
        .orderBy(asc(examQuestions.orderIndex))
        .all();

      const suffix = ' (Bản sao)';
      const baseTitle =
        source.title.length + suffix.length > 200
          ? source.title.slice(0, 200 - suffix.length).trim()
          : source.title;

      const createdExam = tx
        .insert(exams)
        .values({
          gradeId: source.gradeId,
          chapterId: source.chapterId,
          instructorId,
          category: source.category,
          title: `${baseTitle}${suffix}`,
          durationMinutes: source.durationMinutes,
          totalPoints: source.totalPoints,
          shuffleQuestions: source.shuffleQuestions,
          isPublished: false,
        })
        .returning({ id: exams.id })
        .get();

      if (!createdExam) {
        throw new Error('Failed to duplicate exam record');
      }

      for (const q of sourceQuestions) {
        const clonedQuestion = tx
          .insert(questions)
          .values({
            gradeId: q.gradeId,
            chapterId: q.chapterId,
            instructorId,
            bankItemId: q.bankItemId,
            type: q.type as QuestionType,
            difficulty: q.difficulty,
            contentJson: q.contentJson,
            answerKeyJson: q.answerKeyJson,
            explanationMd: q.explanationMd,
            tags: q.tags,
            isPublished: false,
          })
          .returning({ id: questions.id })
          .get();

        if (!clonedQuestion) {
          throw new Error('Failed to duplicate question record');
        }

        tx.insert(examQuestions)
          .values({
            examId: createdExam.id,
            questionId: clonedQuestion.id,
            orderIndex: q.orderIndex,
            points: q.points,
          })
          .run();
      }

      return createdExam.id;
    },
    { behavior: 'immediate' },
  );
}

export type PublishExamTxResult =
  | { status: 'updated'; examId: string; isPublished: boolean }
  | { status: 'not_found' }
  | { status: 'empty_exam' };

export function setInstructorExamPublishAtomic(
  instructorId: string,
  examId: string,
  isPublished: boolean,
): PublishExamTxResult {
  return db.transaction(
    (tx): PublishExamTxResult => {
      const existing = tx
        .select({ id: exams.id })
        .from(exams)
        .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
        .get();

      if (!existing) return { status: 'not_found' };

      if (isPublished) {
        const qCount =
          tx
            .select({ value: count() })
            .from(examQuestions)
            .where(eq(examQuestions.examId, examId))
            .get()?.value ?? 0;

        if (qCount === 0) {
          return { status: 'empty_exam' };
        }
      }

      tx.update(exams)
        .set({ isPublished })
        .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
        .run();

      // Sync question isPublished for this exam's owned questions when publishing
      if (isPublished) {
        const linkedIds = tx
          .select({ questionId: examQuestions.questionId })
          .from(examQuestions)
          .where(eq(examQuestions.examId, examId))
          .all()
          .map((r) => r.questionId);
        if (linkedIds.length > 0) {
          tx.update(questions)
            .set({ isPublished: true })
            .where(and(inArray(questions.id, linkedIds), eq(questions.instructorId, instructorId)))
            .run();
        }
      }

      return { status: 'updated', examId, isPublished };
    },
    { behavior: 'immediate' },
  );
}

export function findInstructorExamWithAttempts(instructorId: string, examId: string) {
  const exam = db
    .select({
      id: exams.id,
      gradeId: exams.gradeId,
      category: exams.category,
      title: exams.title,
      durationMinutes: exams.durationMinutes,
      totalPoints: exams.totalPoints,
      isPublished: exams.isPublished,
    })
    .from(exams)
    .where(and(eq(exams.id, examId), eq(exams.instructorId, instructorId)))
    .get();

  if (!exam) return null;

  // Strictly select only non-PII attempt fields (NO student email, username, or studentId)
  const attempts = db
    .select({
      attemptId: examAttempts.id,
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
    })
    .from(examAttempts)
    .where(eq(examAttempts.examId, exam.id))
    .orderBy(desc(examAttempts.submittedAt), desc(examAttempts.startedAt))
    .all();

  return { exam, attempts };
}
