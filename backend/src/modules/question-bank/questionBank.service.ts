import { randomInt } from 'node:crypto';
import { AppError } from '../../utils/errors.js';
import { normalizeQuestionInput } from '../admin-exams/adminExams.repository.js';
import {
  createBankItemAtomic,
  deleteBankItemAtomic,
  findInstructorBankItemById,
  findInstructorBankItemsByIds,
  importBankItemsAtomic,
  listCandidateBankItemsForSample,
  listInstructorBankItems,
  updateBankItemAtomic,
  verifyChapterOwnershipForGrade,
  type QuestionBankRow,
  type UpsertBankItemData,
} from './questionBank.repository.js';
import type {
  ImportQuestionBankBody,
  ListQuestionBankQuery,
  ParsedQuestionBankItemInput,
  SampleQuestionBankBody,
} from './questionBank.schema.js';

export interface FormattedQuestionBankItem {
  id: string;
  grade_id: number;
  chapter_id: string | null;
  chapter_title: string | null;
  topic: string;
  type: QuestionBankRow['type'];
  difficulty: QuestionBankRow['difficulty'];
  default_points: number;
  content_json: Record<string, unknown>;
  answer_key_json: Record<string, unknown>;
  explanation_md: string | null;
  created_at: string;
  updated_at: string;
  stats: {
    exam_usage_count: number;
    submitted_answer_count: number;
    correct_count: number;
    accuracy_rate: number | null;
  };
}

function formatBankItem(row: QuestionBankRow): FormattedQuestionBankItem {
  return {
    id: row.id,
    grade_id: row.gradeId,
    chapter_id: row.chapterId,
    chapter_title: row.chapterTitle,
    topic: row.topic,
    type: row.type,
    difficulty: row.difficulty,
    default_points: row.defaultPoints,
    content_json: row.contentJson,
    answer_key_json: row.answerKeyJson,
    explanation_md: row.explanationMd,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    stats: {
      exam_usage_count: row.stats.examUsageCount,
      submitted_answer_count: row.stats.submittedAnswerCount,
      correct_count: row.stats.correctCount,
      accuracy_rate: row.stats.accuracyRate,
    },
  };
}

function toUpsertData(input: ParsedQuestionBankItemInput): UpsertBankItemData {
  const normalized = normalizeQuestionInput(input.question);
  return {
    gradeId: input.grade_id,
    chapterId: input.chapter_id,
    topic: input.topic,
    type: normalized.type,
    difficulty: normalized.difficulty,
    defaultPoints: input.default_points,
    contentJson: normalized.contentJson,
    answerKeyJson: normalized.answerKeyJson,
    explanationMd: normalized.explanationMd,
  };
}

function sampleWithoutReplacement<T>(items: T[], count: number): T[] {
  if (count <= 0) return [];
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = randomInt(0, i + 1);
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy.slice(0, count);
}

export function listQuestionBankForAdmin(
  instructorId: string,
  query: ListQuestionBankQuery,
): { items: FormattedQuestionBankItem[]; topics: string[] } {
  const { items, topics } = listInstructorBankItems(instructorId, {
    gradeId: query.grade,
    chapterId: query.chapter_id,
    topic: query.topic,
    type: query.type,
    difficulty: query.difficulty,
    search: query.search,
  });

  return {
    items: items.map(formatBankItem),
    topics,
  };
}

export function createQuestionBankItemForAdmin(
  instructorId: string,
  body: ParsedQuestionBankItemInput,
): FormattedQuestionBankItem {
  const txResult = createBankItemAtomic(instructorId, toUpsertData(body));
  if (txResult.status === 'invalid_chapter') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Chương học không tồn tại, không thuộc khối lớp đã chọn hoặc không thuộc quyền quản lý của bạn.',
    );
  }

  const created = findInstructorBankItemById(instructorId, txResult.id);
  if (!created) {
    throw new AppError(500, 'INTERNAL_ERROR', 'Không thể đọc lại câu hỏi vừa tạo.');
  }
  return formatBankItem(created);
}

export function updateQuestionBankItemForAdmin(
  instructorId: string,
  id: string,
  body: ParsedQuestionBankItemInput,
): FormattedQuestionBankItem {
  const txResult = updateBankItemAtomic(instructorId, id, toUpsertData(body));
  if (txResult.status === 'not_found') {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Không tìm thấy câu hỏi trong ngân hàng thuộc quyền quản lý của bạn.',
    );
  }
  if (txResult.status === 'invalid_chapter') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Chương học không tồn tại, không thuộc khối lớp đã chọn hoặc không thuộc quyền quản lý của bạn.',
    );
  }

  const updated = findInstructorBankItemById(instructorId, txResult.id);
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy câu hỏi.');
  }
  return formatBankItem(updated);
}

export function deleteQuestionBankItemForAdmin(
  instructorId: string,
  id: string,
): { deleted: boolean; id: string } {
  const deleted = deleteBankItemAtomic(instructorId, id);
  if (!deleted) {
    throw new AppError(
      404,
      'NOT_FOUND',
      'Không tìm thấy câu hỏi trong ngân hàng thuộc quyền quản lý của bạn.',
    );
  }
  return { deleted: true, id };
}

export function importQuestionBankForAdmin(
  instructorId: string,
  body: ImportQuestionBankBody,
): { imported_count: number; items: FormattedQuestionBankItem[] } {
  const normalizedItems = body.items.map(toUpsertData);
  const txResult = importBankItemsAtomic(instructorId, normalizedItems);

  if (txResult.status === 'invalid_chapter') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Câu hỏi thứ ${txResult.index + 1} gắn chương học không hợp lệ, không khớp khối lớp hoặc không thuộc quyền quản lý của bạn.`,
    );
  }

  const insertedRows = findInstructorBankItemsByIds(instructorId, txResult.ids);
  return {
    imported_count: insertedRows.length,
    items: insertedRows.map(formatBankItem),
  };
}

export function sampleQuestionBankForAdmin(
  instructorId: string,
  body: SampleQuestionBankBody,
): { items: FormattedQuestionBankItem[] } {
  if (body.chapter_id) {
    if (!verifyChapterOwnershipForGrade(instructorId, body.chapter_id, body.grade_id)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Chương học không tồn tại, không thuộc khối lớp đã chọn hoặc không thuộc quyền quản lý của bạn.',
      );
    }
  }

  const candidates = listCandidateBankItemsForSample(instructorId, {
    gradeId: body.grade_id,
    chapterId: body.chapter_id,
    topic: body.topic,
    excludeIds: body.exclude_ids,
  });

  const knowBucket = candidates.filter((item) => item.difficulty === 'easy');
  const understandBucket = candidates.filter((item) => item.difficulty === 'medium');
  const applyBucket = candidates.filter(
    (item) => item.difficulty === 'hard' || item.difficulty === 'expert',
  );

  const shortages: Array<{
    level: 'know' | 'understand' | 'apply';
    label: string;
    requested: number;
    available: number;
  }> = [];

  if (body.know_count > knowBucket.length) {
    shortages.push({
      level: 'know',
      label: 'Biết',
      requested: body.know_count,
      available: knowBucket.length,
    });
  }
  if (body.understand_count > understandBucket.length) {
    shortages.push({
      level: 'understand',
      label: 'Hiểu',
      requested: body.understand_count,
      available: understandBucket.length,
    });
  }
  if (body.apply_count > applyBucket.length) {
    shortages.push({
      level: 'apply',
      label: 'Vận dụng',
      requested: body.apply_count,
      available: applyBucket.length,
    });
  }

  if (shortages.length > 0) {
    const summary = shortages
      .map((s) => `${s.label} (cần ${s.requested}, hiện có ${s.available})`)
      .join('; ');
    throw new AppError(
      400,
      'INSUFFICIENT_QUESTIONS',
      `Ngân hàng câu hỏi chưa đủ số lượng theo ma trận yêu cầu: ${summary}.`,
      shortages,
    );
  }

  const sampled = [
    ...sampleWithoutReplacement(knowBucket, body.know_count),
    ...sampleWithoutReplacement(understandBucket, body.understand_count),
    ...sampleWithoutReplacement(applyBucket, body.apply_count),
  ];

  return {
    items: sampled.map(formatBankItem),
  };
}
