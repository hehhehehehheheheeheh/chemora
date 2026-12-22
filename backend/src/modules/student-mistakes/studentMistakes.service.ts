import type { QuestionDifficulty, QuestionType } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import { gradeQuestion } from '../student-exams/studentExams.service.js';
import {
  findStudentMistakeGradingRecord,
  hasActiveAttemptContainingQuestion,
  hasSubmittedMistakeForQuestion,
  listActiveAttemptQuestionIds,
  listSubmittedWrongAnswersForStudent,
  recordMistakeRetry,
  upsertMistakeResolvedStatus,
} from './studentMistakes.repository.js';
import type { ListMistakesQuery } from './studentMistakes.schema.js';

// Allowlist sanitizer for public question content_json so secret keys can never leak
function sanitizePublicQuestionContent(
  type: QuestionType,
  raw: Record<string, unknown>,
): Record<string, unknown> {
  const prompt_md = typeof raw.prompt_md === 'string' ? raw.prompt_md : '';
  const image_url = typeof raw.image_url === 'string' ? raw.image_url : undefined;

  if (type === 'mcq') {
    const options = Array.isArray(raw.options)
      ? raw.options
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            id: String(item.id ?? ''),
            text_md: String(item.text_md ?? ''),
          }))
      : [];
    return { prompt_md, ...(image_url ? { image_url } : {}), options };
  }

  if (type === 'true_false_4') {
    const statements = Array.isArray(raw.statements)
      ? raw.statements
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item) => ({
            id: String(item.id ?? ''),
            text_md: String(item.text_md ?? ''),
          }))
      : [];
    return { prompt_md, ...(image_url ? { image_url } : {}), statements };
  }

  if (type === 'short_calc') {
    const unit = typeof raw.unit === 'string' ? raw.unit : undefined;
    return { prompt_md, ...(image_url ? { image_url } : {}), ...(unit ? { unit } : {}) };
  }

  return { prompt_md, ...(image_url ? { image_url } : {}) };
}

function isSubmittedValueSkipped(type: QuestionType, value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (type === 'true_false_4') {
    if (typeof value !== 'object' || Array.isArray(value)) return true;
    const entries = Object.values(value as Record<string, unknown>);
    return !entries.some((v) => typeof v === 'boolean');
  }
  return false;
}

function resolveQuestionTopic(tags: string[] | null, chapterTitle: string | null): string {
  const firstTag = Array.isArray(tags) && typeof tags[0] === 'string' ? tags[0].trim() : '';
  if (firstTag.length > 0) return firstTag;
  const trimmedChapter = chapterTitle?.trim() ?? '';
  if (trimmedChapter.length > 0) return trimmedChapter;
  return 'Chưa phân loại';
}

function extractSearchableContentText(content: Record<string, unknown>): string {
  const parts: string[] = [];
  if (typeof content.prompt_md === 'string') parts.push(content.prompt_md);
  if (Array.isArray(content.options)) {
    for (const opt of content.options) {
      if (opt && typeof opt === 'object' && typeof (opt as Record<string, unknown>).text_md === 'string') {
        parts.push((opt as Record<string, unknown>).text_md as string);
      }
    }
  }
  if (Array.isArray(content.statements)) {
    for (const stmt of content.statements) {
      if (stmt && typeof stmt === 'object' && typeof (stmt as Record<string, unknown>).text_md === 'string') {
        parts.push((stmt as Record<string, unknown>).text_md as string);
      }
    }
  }
  return parts.join(' ');
}

interface GroupedMistakeInternal {
  questionId: string;
  gradeId: number;
  chapterId: string | null;
  chapterTitle: string | null;
  topic: string;
  type: QuestionType;
  difficulty: QuestionDifficulty;
  contentJson: Record<string, unknown>;
  wrongCount: number;
  latestWrongAt: Date;
  latestSubmittedValue: unknown;
  latestEarnedPoints: number;
  latestAttemptId: string;
  latestExamId: string;
  latestExamTitle: string;
  reviewIsResolved: boolean;
  reviewResolvedAt: Date | null;
  reviewLastReviewedAt: Date | null;
  reviewRetryCount: number;
  reviewCorrectRetryCount: number;
  reviewLastRetryIsCorrect: boolean | null;
}

export async function getStudentMistakes(studentId: string, query: ListMistakesQuery) {
  const now = new Date();
  const [rawRows, activeQuestionIds] = await Promise.all([
    listSubmittedWrongAnswersForStudent(studentId),
    listActiveAttemptQuestionIds(studentId, now),
  ]);

  const groupedMap = new Map<string, GroupedMistakeInternal>();

  for (const row of rawRows) {
    const wrongAt = row.attemptSubmittedAt ?? row.attemptStartedAt;
    const submittedValue = row.submittedAnswerJson?.value ?? null;
    const existing = groupedMap.get(row.questionId);

    if (!existing) {
      groupedMap.set(row.questionId, {
        questionId: row.questionId,
        gradeId: row.gradeId,
        chapterId: row.chapterId,
        chapterTitle: row.chapterTitle ?? null,
        topic: resolveQuestionTopic(row.tags, row.chapterTitle ?? null),
        type: row.type,
        difficulty: row.difficulty,
        contentJson: sanitizePublicQuestionContent(row.type, row.contentJson),
        wrongCount: 1,
        latestWrongAt: wrongAt,
        latestSubmittedValue: submittedValue,
        latestEarnedPoints: row.earnedPoints,
        latestAttemptId: row.attemptId,
        latestExamId: row.examId,
        latestExamTitle: row.examTitle,
        reviewIsResolved: Boolean(row.reviewIsResolved),
        reviewResolvedAt: row.reviewResolvedAt ?? null,
        reviewLastReviewedAt: row.reviewLastReviewedAt ?? null,
        reviewRetryCount: row.reviewRetryCount ?? 0,
        reviewCorrectRetryCount: row.reviewCorrectRetryCount ?? 0,
        reviewLastRetryIsCorrect: row.reviewLastRetryIsCorrect ?? null,
      });
    } else {
      existing.wrongCount += 1;
      if (wrongAt.getTime() >= existing.latestWrongAt.getTime()) {
        existing.latestWrongAt = wrongAt;
        existing.latestSubmittedValue = submittedValue;
        existing.latestEarnedPoints = row.earnedPoints;
        existing.latestAttemptId = row.attemptId;
        existing.latestExamId = row.examId;
        existing.latestExamTitle = row.examTitle;
      }
    }
  }

  const allItems = Array.from(groupedMap.values()).map((entry) => {
    const isResolved = Boolean(
      entry.reviewIsResolved &&
        entry.reviewResolvedAt &&
        entry.reviewResolvedAt.getTime() >= entry.latestWrongAt.getTime(),
    );

    return {
      question_id: entry.questionId,
      grade_id: entry.gradeId,
      chapter_id: entry.chapterId,
      chapter_title: entry.chapterTitle,
      topic: entry.topic,
      type: entry.type,
      difficulty: entry.difficulty,
      content_json: entry.contentJson,
      wrong_count: entry.wrongCount,
      latest_wrong_at: entry.latestWrongAt.toISOString(),
      latest_submitted_value: entry.latestSubmittedValue,
      was_skipped: isSubmittedValueSkipped(entry.type, entry.latestSubmittedValue),
      is_partial: entry.latestEarnedPoints > 0,
      latest_attempt_id: entry.latestAttemptId,
      latest_exam_id: entry.latestExamId,
      latest_exam_title: entry.latestExamTitle,
      is_resolved: isResolved,
      resolved_at: isResolved && entry.reviewResolvedAt ? entry.reviewResolvedAt.toISOString() : null,
      last_reviewed_at: entry.reviewLastReviewedAt ? entry.reviewLastReviewedAt.toISOString() : null,
      retry_count: entry.reviewRetryCount,
      correct_retry_count: entry.reviewCorrectRetryCount,
      last_retry_is_correct: entry.reviewLastRetryIsCorrect,
      in_active_attempt: activeQuestionIds.has(entry.questionId),
    };
  });

  // Sort: unresolved first, then latest_wrong_at descending
  allItems.sort((a, b) => {
    if (a.is_resolved !== b.is_resolved) return a.is_resolved ? 1 : -1;
    return new Date(b.latest_wrong_at).getTime() - new Date(a.latest_wrong_at).getTime();
  });

  // Compute unfiltered summary & filters_meta across ALL of the student's mistakes
  const totalSaved = allItems.length;
  let resolvedCount = 0;
  const topicAgg = new Map<
    string,
    { topic: string; grade_id: number; unresolved_count: number; total_count: number }
  >();
  const topicSet = new Set<string>();
  const chapterMap = new Map<string, { id: string; title: string; grade_id: number }>();

  for (const item of allItems) {
    if (item.is_resolved) resolvedCount += 1;
    topicSet.add(item.topic);

    const topicKey = `${item.grade_id}::${item.topic}`;
    const existingTopic = topicAgg.get(topicKey);
    if (!existingTopic) {
      topicAgg.set(topicKey, {
        topic: item.topic,
        grade_id: item.grade_id,
        unresolved_count: item.is_resolved ? 0 : 1,
        total_count: 1,
      });
    } else {
      existingTopic.total_count += 1;
      if (!item.is_resolved) existingTopic.unresolved_count += 1;
    }

    if (item.chapter_id && item.chapter_title) {
      chapterMap.set(item.chapter_id, {
        id: item.chapter_id,
        title: item.chapter_title,
        grade_id: item.grade_id,
      });
    }
  }

  const unresolvedCount = totalSaved - resolvedCount;
  const improvementRate = totalSaved > 0 ? Math.round((resolvedCount / totalSaved) * 100) : 0;

  const byTopic = Array.from(topicAgg.values()).sort((a, b) => {
    if (b.unresolved_count !== a.unresolved_count) return b.unresolved_count - a.unresolved_count;
    if (b.total_count !== a.total_count) return b.total_count - a.total_count;
    return a.topic.localeCompare(b.topic, 'vi');
  });

  const filtersMeta = {
    topics: Array.from(topicSet).sort((a, b) => a.localeCompare(b, 'vi')),
    chapters: Array.from(chapterMap.values()).sort((a, b) => {
      if (a.grade_id !== b.grade_id) return a.grade_id - b.grade_id;
      return a.title.localeCompare(b.title, 'vi');
    }),
  };

  // Apply query filters
  const searchNeedle = query.search?.toLowerCase() ?? null;
  const filteredItems = allItems.filter((item) => {
    if (query.grade !== undefined && item.grade_id !== query.grade) return false;
    if (query.chapter_id !== undefined && item.chapter_id !== query.chapter_id) return false;
    if (query.topic !== undefined && item.topic !== query.topic) return false;
    if (query.difficulty !== undefined && item.difficulty !== query.difficulty) return false;
    if (query.status === 'unresolved' && item.is_resolved) return false;
    if (query.status === 'resolved' && !item.is_resolved) return false;
    if (searchNeedle) {
      const haystack = [
        extractSearchableContentText(item.content_json),
        item.topic,
        item.chapter_title ?? '',
        item.latest_exam_title,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchNeedle)) return false;
    }
    return true;
  });

  return {
    items: filteredItems,
    summary: {
      total_saved: totalSaved,
      resolved_count: resolvedCount,
      unresolved_count: unresolvedCount,
      improvement_rate: improvementRate,
      by_topic: byTopic,
    },
    filters_meta: filtersMeta,
  };
}

export async function getMistakeSolutionForStudent(studentId: string, questionId: string) {
  const record = await findStudentMistakeGradingRecord(studentId, questionId);
  if (!record) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy câu hỏi này trong sổ tay câu sai của bạn.');
  }

  const inActive = await hasActiveAttemptContainingQuestion(studentId, questionId, new Date());
  if (inActive) {
    throw new AppError(
      409,
      'ACTIVE_ATTEMPT_IN_PROGRESS',
      'Bạn đang làm bài thi có câu hỏi này. Hãy nộp bài trước khi xem lời giải.',
    );
  }

  return {
    question_id: record.questionId,
    answer_key_json: record.answerKeyJson,
    explanation_md: record.explanationMd,
  };
}

export async function updateMistakeStatusForStudent(
  studentId: string,
  questionId: string,
  isResolved: boolean,
) {
  const exists = await hasSubmittedMistakeForQuestion(studentId, questionId);
  if (!exists) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy câu hỏi này trong sổ tay câu sai của bạn.');
  }

  const now = new Date();
  const updated = upsertMistakeResolvedStatus({
    studentId,
    questionId,
    isResolved,
    now,
  });

  return {
    question_id: updated.questionId,
    is_resolved: updated.isResolved,
    resolved_at: updated.resolvedAt ? updated.resolvedAt.toISOString() : null,
    last_reviewed_at: updated.lastReviewedAt.toISOString(),
    retry_count: updated.retryCount,
    correct_retry_count: updated.correctRetryCount,
    last_retry_is_correct: updated.lastRetryIsCorrect,
  };
}

export async function retryMistakeForStudent(
  studentId: string,
  questionId: string,
  submittedValue: unknown,
) {
  const record = await findStudentMistakeGradingRecord(studentId, questionId);
  if (!record) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy câu hỏi này trong sổ tay câu sai của bạn.');
  }

  const now = new Date();
  const inActive = await hasActiveAttemptContainingQuestion(studentId, questionId, now);
  if (inActive) {
    throw new AppError(
      409,
      'ACTIVE_ATTEMPT_IN_PROGRESS',
      'Bạn đang làm bài thi có câu hỏi này. Hãy nộp bài trước khi tự luyện lại câu này.',
    );
  }

  const graded = gradeQuestion(record.type, 1, record.answerKeyJson, submittedValue);
  const isCorrect = graded.isCorrect === true;

  const updated = recordMistakeRetry({
    studentId,
    questionId,
    isCorrect,
    submittedValue,
    now,
  });

  const effectiveIsResolved = Boolean(
    updated.isResolved &&
      updated.resolvedAt &&
      updated.resolvedAt.getTime() >= record.latestWrongAt.getTime(),
  );

  return {
    question_id: record.questionId,
    is_correct: isCorrect,
    submitted_value: submittedValue,
    answer_key_json: record.answerKeyJson,
    explanation_md: record.explanationMd,
    retry_count: updated.retryCount,
    correct_retry_count: updated.correctRetryCount,
    is_resolved: effectiveIsResolved,
  };
}
