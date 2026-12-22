import { and, desc, eq, inArray, notInArray } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  attemptAnswers,
  chapters,
  examAttempts,
  examQuestions,
  questionBankItems,
  questions,
  type QuestionDifficulty,
  type QuestionType,
} from '../../db/schema.js';

export interface BankItemStatsRecord {
  examUsageCount: number;
  submittedAnswerCount: number;
  correctCount: number;
  accuracyRate: number | null;
}

export interface QuestionBankRow {
  id: string;
  gradeId: number;
  chapterId: string | null;
  chapterTitle: string | null;
  topic: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  defaultPoints: number;
  contentJson: Record<string, unknown>;
  answerKeyJson: Record<string, unknown>;
  explanationMd: string | null;
  createdAt: Date;
  updatedAt: Date;
  stats: BankItemStatsRecord;
}

export interface UpsertBankItemData {
  gradeId: number;
  chapterId: string | null;
  topic: string;
  type: 'mcq' | 'true_false_4' | 'short_calc';
  difficulty: QuestionDifficulty;
  defaultPoints: number;
  contentJson: Record<string, unknown>;
  answerKeyJson: Record<string, unknown>;
  explanationMd: string | null;
}

export function normalizeVietnameseSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

const EMPTY_STATS: BankItemStatsRecord = {
  examUsageCount: 0,
  submittedAnswerCount: 0,
  correctCount: 0,
  accuracyRate: null,
};

function computeStatsByBankItemId(
  instructorId: string,
  bankItemIds: string[],
): Map<string, BankItemStatsRecord> {
  const result = new Map<string, BankItemStatsRecord>();
  if (bankItemIds.length === 0) return result;

  const usageRows = db
    .select({
      bankItemId: questions.bankItemId,
      examId: examQuestions.examId,
    })
    .from(examQuestions)
    .innerJoin(questions, eq(examQuestions.questionId, questions.id))
    .where(
      and(
        eq(questions.instructorId, instructorId),
        inArray(questions.bankItemId, bankItemIds),
      ),
    )
    .all();

  const examSetByBankId = new Map<string, Set<string>>();
  for (const row of usageRows) {
    if (!row.bankItemId) continue;
    let set = examSetByBankId.get(row.bankItemId);
    if (!set) {
      set = new Set<string>();
      examSetByBankId.set(row.bankItemId, set);
    }
    set.add(row.examId);
  }

  // Strictly submitted attempts only — never count in_progress attempts
  const answerRows = db
    .select({
      bankItemId: questions.bankItemId,
      isCorrect: attemptAnswers.isCorrect,
    })
    .from(attemptAnswers)
    .innerJoin(examAttempts, eq(attemptAnswers.attemptId, examAttempts.id))
    .innerJoin(questions, eq(attemptAnswers.questionId, questions.id))
    .where(
      and(
        eq(examAttempts.status, 'submitted'),
        eq(questions.instructorId, instructorId),
        inArray(questions.bankItemId, bankItemIds),
      ),
    )
    .all();

  const answerCountByBankId = new Map<string, number>();
  const correctCountByBankId = new Map<string, number>();
  for (const row of answerRows) {
    if (!row.bankItemId) continue;
    answerCountByBankId.set(row.bankItemId, (answerCountByBankId.get(row.bankItemId) ?? 0) + 1);
    if (row.isCorrect === true) {
      correctCountByBankId.set(row.bankItemId, (correctCountByBankId.get(row.bankItemId) ?? 0) + 1);
    }
  }

  for (const id of bankItemIds) {
    const examUsageCount = examSetByBankId.get(id)?.size ?? 0;
    const submittedAnswerCount = answerCountByBankId.get(id) ?? 0;
    const correctCount = correctCountByBankId.get(id) ?? 0;
    const accuracyRate =
      submittedAnswerCount > 0
        ? Number(((correctCount / submittedAnswerCount) * 100).toFixed(1))
        : null;
    result.set(id, {
      examUsageCount,
      submittedAnswerCount,
      correctCount,
      accuracyRate,
    });
  }

  return result;
}

type BankTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function isValidInstructorChapterForGrade(
  tx: BankTx | typeof db,
  instructorId: string,
  chapterId: string,
  gradeId: number,
): boolean {
  const ch = tx
    .select({ id: chapters.id })
    .from(chapters)
    .where(
      and(
        eq(chapters.id, chapterId),
        eq(chapters.instructorId, instructorId),
        eq(chapters.gradeId, gradeId),
      ),
    )
    .get();
  return Boolean(ch);
}

export function verifyChapterOwnershipForGrade(
  instructorId: string,
  chapterId: string,
  gradeId: number,
): boolean {
  return isValidInstructorChapterForGrade(db, instructorId, chapterId, gradeId);
}

export function listInstructorBankItems(
  instructorId: string,
  filters: {
    gradeId?: number;
    chapterId?: string;
    topic?: string;
    type?: 'mcq' | 'true_false_4' | 'short_calc';
    difficulty?: QuestionDifficulty;
    search?: string;
  },
): { items: QuestionBankRow[]; topics: string[] } {
  const conditions = [eq(questionBankItems.instructorId, instructorId)];
  if (filters.gradeId !== undefined) conditions.push(eq(questionBankItems.gradeId, filters.gradeId));
  if (filters.chapterId !== undefined) {
    conditions.push(eq(questionBankItems.chapterId, filters.chapterId));
  }
  if (filters.topic !== undefined) conditions.push(eq(questionBankItems.topic, filters.topic));
  if (filters.type !== undefined) conditions.push(eq(questionBankItems.type, filters.type));
  if (filters.difficulty !== undefined) {
    conditions.push(eq(questionBankItems.difficulty, filters.difficulty));
  }

  const rawRows = db
    .select({
      id: questionBankItems.id,
      gradeId: questionBankItems.gradeId,
      chapterId: questionBankItems.chapterId,
      chapterTitle: chapters.title,
      topic: questionBankItems.topic,
      type: questionBankItems.type,
      difficulty: questionBankItems.difficulty,
      defaultPoints: questionBankItems.defaultPoints,
      contentJson: questionBankItems.contentJson,
      answerKeyJson: questionBankItems.answerKeyJson,
      explanationMd: questionBankItems.explanationMd,
      createdAt: questionBankItems.createdAt,
      updatedAt: questionBankItems.updatedAt,
    })
    .from(questionBankItems)
    .leftJoin(
      chapters,
      and(
        eq(questionBankItems.chapterId, chapters.id),
        eq(chapters.instructorId, instructorId),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(questionBankItems.updatedAt), desc(questionBankItems.createdAt))
    .all();

  // Distinct topics scoped to instructor (+ grade if selected) so dropdown stays navigable
  const topicConditions = [eq(questionBankItems.instructorId, instructorId)];
  if (filters.gradeId !== undefined) {
    topicConditions.push(eq(questionBankItems.gradeId, filters.gradeId));
  }
  const topicRows = db
    .selectDistinct({ topic: questionBankItems.topic })
    .from(questionBankItems)
    .where(and(...topicConditions))
    .all();
  const topics = topicRows
    .map((r) => r.topic)
    .filter((t) => t.trim().length > 0)
    .sort((a, b) => a.localeCompare(b, 'vi'));

  const normalizedSearch = filters.search ? normalizeVietnameseSearch(filters.search) : '';
  const filteredRows = normalizedSearch
    ? rawRows.filter((row) => {
        const prompt =
          typeof row.contentJson?.prompt_md === 'string' ? row.contentJson.prompt_md : '';
        return (
          normalizeVietnameseSearch(row.topic).includes(normalizedSearch) ||
          normalizeVietnameseSearch(prompt).includes(normalizedSearch)
        );
      })
    : rawRows;

  const statsMap = computeStatsByBankItemId(
    instructorId,
    filteredRows.map((r) => r.id),
  );

  const items: QuestionBankRow[] = filteredRows.map((row) => ({
    ...row,
    chapterTitle: row.chapterTitle ?? null,
    stats: statsMap.get(row.id) ?? EMPTY_STATS,
  }));

  return { items, topics };
}

export function findInstructorBankItemsByIds(
  instructorId: string,
  ids: string[],
): QuestionBankRow[] {
  if (ids.length === 0) return [];
  const rawRows = db
    .select({
      id: questionBankItems.id,
      gradeId: questionBankItems.gradeId,
      chapterId: questionBankItems.chapterId,
      chapterTitle: chapters.title,
      topic: questionBankItems.topic,
      type: questionBankItems.type,
      difficulty: questionBankItems.difficulty,
      defaultPoints: questionBankItems.defaultPoints,
      contentJson: questionBankItems.contentJson,
      answerKeyJson: questionBankItems.answerKeyJson,
      explanationMd: questionBankItems.explanationMd,
      createdAt: questionBankItems.createdAt,
      updatedAt: questionBankItems.updatedAt,
    })
    .from(questionBankItems)
    .leftJoin(
      chapters,
      and(
        eq(questionBankItems.chapterId, chapters.id),
        eq(chapters.instructorId, instructorId),
      ),
    )
    .where(and(eq(questionBankItems.instructorId, instructorId), inArray(questionBankItems.id, ids)))
    .all();

  const statsMap = computeStatsByBankItemId(
    instructorId,
    rawRows.map((r) => r.id),
  );
  const byId = new Map<string, QuestionBankRow>();
  for (const row of rawRows) {
    byId.set(row.id, {
      ...row,
      chapterTitle: row.chapterTitle ?? null,
      stats: statsMap.get(row.id) ?? EMPTY_STATS,
    });
  }
  return ids.map((id) => byId.get(id)).filter((item): item is QuestionBankRow => Boolean(item));
}

export function findInstructorBankItemById(
  instructorId: string,
  id: string,
): QuestionBankRow | null {
  return findInstructorBankItemsByIds(instructorId, [id])[0] ?? null;
}

export type CreateBankItemTxResult =
  | { status: 'created'; id: string }
  | { status: 'invalid_chapter' };

export function createBankItemAtomic(
  instructorId: string,
  input: UpsertBankItemData,
): CreateBankItemTxResult {
  return db.transaction(
    (tx): CreateBankItemTxResult => {
      if (input.chapterId) {
        if (!isValidInstructorChapterForGrade(tx, instructorId, input.chapterId, input.gradeId)) {
          return { status: 'invalid_chapter' };
        }
      }

      const now = new Date();
      const inserted = tx
        .insert(questionBankItems)
        .values({
          instructorId,
          gradeId: input.gradeId,
          chapterId: input.chapterId,
          topic: input.topic,
          type: input.type,
          difficulty: input.difficulty,
          contentJson: input.contentJson,
          answerKeyJson: input.answerKeyJson,
          explanationMd: input.explanationMd,
          defaultPoints: input.defaultPoints,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: questionBankItems.id })
        .get();

      if (!inserted) {
        throw new Error('Failed to create question bank item');
      }

      return { status: 'created', id: inserted.id };
    },
    { behavior: 'immediate' },
  );
}

export type UpdateBankItemTxResult =
  | { status: 'updated'; id: string }
  | { status: 'not_found' }
  | { status: 'invalid_chapter' };

export function updateBankItemAtomic(
  instructorId: string,
  id: string,
  input: UpsertBankItemData,
): UpdateBankItemTxResult {
  return db.transaction(
    (tx): UpdateBankItemTxResult => {
      const existing = tx
        .select({ id: questionBankItems.id })
        .from(questionBankItems)
        .where(
          and(eq(questionBankItems.id, id), eq(questionBankItems.instructorId, instructorId)),
        )
        .get();

      if (!existing) {
        return { status: 'not_found' };
      }

      if (input.chapterId) {
        if (!isValidInstructorChapterForGrade(tx, instructorId, input.chapterId, input.gradeId)) {
          return { status: 'invalid_chapter' };
        }
      }

      // Strictly updates question_bank_items ONLY; never mutates exam snapshots in questions
      tx.update(questionBankItems)
        .set({
          gradeId: input.gradeId,
          chapterId: input.chapterId,
          topic: input.topic,
          type: input.type,
          difficulty: input.difficulty,
          contentJson: input.contentJson,
          answerKeyJson: input.answerKeyJson,
          explanationMd: input.explanationMd,
          defaultPoints: input.defaultPoints,
          updatedAt: new Date(),
        })
        .where(
          and(eq(questionBankItems.id, id), eq(questionBankItems.instructorId, instructorId)),
        )
        .run();

      return { status: 'updated', id };
    },
    { behavior: 'immediate' },
  );
}

export function deleteBankItemAtomic(instructorId: string, id: string): boolean {
  const deleted = db
    .delete(questionBankItems)
    .where(and(eq(questionBankItems.id, id), eq(questionBankItems.instructorId, instructorId)))
    .returning({ id: questionBankItems.id })
    .get();
  return Boolean(deleted);
}

export type ImportBankItemsTxResult =
  | { status: 'imported'; ids: string[] }
  | { status: 'invalid_chapter'; index: number };

export function importBankItemsAtomic(
  instructorId: string,
  items: UpsertBankItemData[],
): ImportBankItemsTxResult {
  return db.transaction(
    (tx): ImportBankItemsTxResult => {
      // Validate ALL chapters upfront before inserting anything (atomic all-or-nothing)
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i]!;
        if (item.chapterId) {
          if (!isValidInstructorChapterForGrade(tx, instructorId, item.chapterId, item.gradeId)) {
            return { status: 'invalid_chapter', index: i };
          }
        }
      }

      const now = new Date();
      const ids: string[] = [];
      for (const item of items) {
        const inserted = tx
          .insert(questionBankItems)
          .values({
            instructorId,
            gradeId: item.gradeId,
            chapterId: item.chapterId,
            topic: item.topic,
            type: item.type,
            difficulty: item.difficulty,
            contentJson: item.contentJson,
            answerKeyJson: item.answerKeyJson,
            explanationMd: item.explanationMd,
            defaultPoints: item.defaultPoints,
            createdAt: now,
            updatedAt: now,
          })
          .returning({ id: questionBankItems.id })
          .get();

        if (!inserted) {
          throw new Error('Failed to import question bank item');
        }
        ids.push(inserted.id);
      }

      return { status: 'imported', ids };
    },
    { behavior: 'immediate' },
  );
}

export function listCandidateBankItemsForSample(
  instructorId: string,
  filters: {
    gradeId: number;
    chapterId: string | null;
    topic: string | null;
    excludeIds: string[];
  },
): QuestionBankRow[] {
  const conditions = [
    eq(questionBankItems.instructorId, instructorId),
    eq(questionBankItems.gradeId, filters.gradeId),
  ];

  if (filters.chapterId) {
    conditions.push(eq(questionBankItems.chapterId, filters.chapterId));
  }
  if (filters.topic) {
    conditions.push(eq(questionBankItems.topic, filters.topic));
  }
  if (filters.excludeIds.length > 0) {
    conditions.push(notInArray(questionBankItems.id, filters.excludeIds));
  }

  const rawRows = db
    .select({
      id: questionBankItems.id,
      gradeId: questionBankItems.gradeId,
      chapterId: questionBankItems.chapterId,
      chapterTitle: chapters.title,
      topic: questionBankItems.topic,
      type: questionBankItems.type,
      difficulty: questionBankItems.difficulty,
      defaultPoints: questionBankItems.defaultPoints,
      contentJson: questionBankItems.contentJson,
      answerKeyJson: questionBankItems.answerKeyJson,
      explanationMd: questionBankItems.explanationMd,
      createdAt: questionBankItems.createdAt,
      updatedAt: questionBankItems.updatedAt,
    })
    .from(questionBankItems)
    .leftJoin(
      chapters,
      and(
        eq(questionBankItems.chapterId, chapters.id),
        eq(chapters.instructorId, instructorId),
      ),
    )
    .where(and(...conditions))
    .all();

  const statsMap = computeStatsByBankItemId(
    instructorId,
    rawRows.map((r) => r.id),
  );

  return rawRows.map((row) => ({
    ...row,
    chapterTitle: row.chapterTitle ?? null,
    stats: statsMap.get(row.id) ?? EMPTY_STATS,
  }));
}
