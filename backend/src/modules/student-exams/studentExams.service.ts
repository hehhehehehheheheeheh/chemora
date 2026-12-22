import type { AttemptStatus, ExamCategory, QuestionType } from '../../db/schema.js';
import type { StudentUserContext } from '../../plugins/studentAuth.js';
import { AppError } from '../../utils/errors.js';
import {
  countQuestionsByExamIds,
  findAttemptWithExamById,
  findPublishedExamById,
  type GradingQuestionRow,
  listAttemptAnswers,
  listGradingQuestionsForExam,
  listPublicQuestionsForExam,
  listPublishedExams,
  listStudentAttemptHistory,
  listStudentAttemptsForExams,
  saveSubmissionAndMarkSubmitted,
  startOrReuseExamAttemptAtomic,
  updateAttemptDraftAnswers,
} from './studentExams.repository.js';
import type { SaveDraftBody, SubmitAttemptBody } from './studentExams.schema.js';

export type DraftAnswerMap = Record<string, string | Record<string, boolean>>;

// Allowlist sanitizer for public question content_json so stray secret keys can never leak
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

function sanitizeDraftMap(raw: unknown): DraftAnswerMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: DraftAnswerMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof val === 'string') {
      result[key] = val;
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      const boolMap: Record<string, boolean> = {};
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        if (typeof subVal === 'boolean') {
          boolMap[subKey] = subVal;
        }
      }
      if (Object.keys(boolMap).length > 0) {
        result[key] = boolMap;
      }
    }
  }
  return result;
}

export function gradeQuestion(
  type: QuestionType,
  points: number,
  answerKey: Record<string, unknown>,
  submittedValue: unknown,
): { isCorrect: boolean | null; earnedPoints: number } {
  if (submittedValue === undefined || submittedValue === null) {
    return { isCorrect: false, earnedPoints: 0 };
  }

  if (type === 'mcq') {
    if (typeof submittedValue !== 'string') {
      return { isCorrect: false, earnedPoints: 0 };
    }
    const expected = String(answerKey.correct_option ?? '').trim().toUpperCase();
    const actual = submittedValue.trim().toUpperCase();
    const ok = expected.length > 0 && actual.length > 0 && actual === expected;
    return { isCorrect: ok, earnedPoints: ok ? points : 0 };
  }

  if (type === 'true_false_4') {
    if (typeof submittedValue !== 'object' || Array.isArray(submittedValue)) {
      return { isCorrect: false, earnedPoints: 0 };
    }
    const expectedMap =
      answerKey.answers && typeof answerKey.answers === 'object' && !Array.isArray(answerKey.answers)
        ? (answerKey.answers as Record<string, unknown>)
        : {};
    const submittedMap = submittedValue as Record<string, unknown>;

    const keys = Object.keys(expectedMap);
    if (keys.length === 0) return { isCorrect: false, earnedPoints: 0 };

    let matched = 0;
    for (const key of keys) {
      const expectedVal = expectedMap[key];
      const actualVal = submittedMap[key];
      // Strict boolean equality: NEVER coerce string "false" into boolean true
      if (typeof expectedVal === 'boolean' && typeof actualVal === 'boolean' && actualVal === expectedVal) {
        matched += 1;
      }
    }

    // Standard GDPT 4-statement partial scoring ratio: 1->10%, 2->25%, 3->50%, 4->100%
    const ratio =
      keys.length === 4
        ? matched === 4
          ? 1
          : matched === 3
            ? 0.5
            : matched === 2
              ? 0.25
              : matched === 1
                ? 0.1
                : 0
        : matched / keys.length;

    return {
      isCorrect: matched === keys.length,
      earnedPoints: Number((points * ratio).toFixed(2)),
    };
  }

  if (type === 'short_calc') {
    const expectedNum = Number(answerKey.expected_value);
    const tolerance = Number(answerKey.tolerance ?? 0.01);
    if (!Number.isFinite(expectedNum) || !Number.isFinite(tolerance)) {
      return { isCorrect: false, earnedPoints: 0 };
    }

    let parsedNum: number;
    if (typeof submittedValue === 'number') {
      parsedNum = submittedValue;
    } else if (typeof submittedValue === 'string') {
      const normalized = submittedValue.trim().replace(',', '.');
      // Reject empty/whitespace-only string (NEVER allow Number(" ") === 0)
      if (normalized.length === 0) {
        return { isCorrect: false, earnedPoints: 0 };
      }
      parsedNum = Number(normalized);
    } else {
      return { isCorrect: false, earnedPoints: 0 };
    }

    if (!Number.isFinite(parsedNum)) {
      return { isCorrect: false, earnedPoints: 0 };
    }

    const ok = Math.abs(parsedNum - expectedNum) <= Math.max(0, tolerance);
    return { isCorrect: ok, earnedPoints: ok ? points : 0 };
  }

  // Essay / matching require manual or specialized grading
  return { isCorrect: null, earnedPoints: 0 };
}

type FinalizableAttempt = {
  id: string;
  examId: string;
  status: AttemptStatus;
  examCategory: ExamCategory;
  expiresAt: Date;
  draftAnswersJson: Record<string, unknown> | null;
};

function gradeQuestionsFromMap(
  gradingQuestions: GradingQuestionRow[],
  answerByQuestionId: Map<string, unknown>,
) {
  let totalScore = 0;
  let correctCount = 0;

  const answersToPersist: Array<{
    questionId: string;
    submittedAnswerJson: Record<string, unknown>;
    isCorrect: boolean | null;
    earnedPoints: number;
  }> = [];

  const results = gradingQuestions.map((q) => {
    const submittedValue = answerByQuestionId.get(q.id) ?? null;
    const graded = gradeQuestion(q.type, q.points, q.answerKeyJson, submittedValue);
    totalScore += graded.earnedPoints;
    if (graded.isCorrect === true) correctCount += 1;

    answersToPersist.push({
      questionId: q.id,
      submittedAnswerJson: { value: submittedValue },
      isCorrect: graded.isCorrect,
      earnedPoints: graded.earnedPoints,
    });

    return {
      question_id: q.id,
      order_index: q.orderIndex,
      type: q.type,
      points: q.points,
      content_json: sanitizePublicQuestionContent(q.type, q.contentJson),
      submitted_value: submittedValue,
      answer_key_json: q.answerKeyJson,
      explanation_md: q.explanationMd,
      is_correct: graded.isCorrect,
      earned_points: graded.earnedPoints,
    };
  });

  const roundedScore = Number(totalScore.toFixed(2));
  return {
    gradingQuestions,
    roundedScore,
    correctCount,
    answersToPersist,
    results,
  };
}

async function gradeAndBuildPersistence(
  examId: string,
  answerByQuestionId: Map<string, unknown>,
) {
  const gradingQuestions = await listGradingQuestionsForExam(examId);
  return gradeQuestionsFromMap(gradingQuestions, answerByQuestionId);
}

export async function finalizeExpiredTimedAttemptIfNeeded(
  attempt: FinalizableAttempt,
  options: { graceMs?: number } = {},
): Promise<
  | { finalized: false }
  | {
      finalized: true;
      saved: boolean;
      score: number;
      correctCount: number;
      submittedAt: Date;
      isOvertime: true;
    }
> {
  // Strict server-authoritative deadline: default graceMs = 0 (immediately expired after expiresAt)
  const graceMs = options.graceMs ?? 0;
  if (attempt.status !== 'in_progress') {
    return { finalized: false };
  }
  if (attempt.examCategory === 'practice') {
    return { finalized: false };
  }
  if (Date.now() <= attempt.expiresAt.getTime() + graceMs) {
    return { finalized: false };
  }

  const draftMap = sanitizeDraftMap(attempt.draftAnswersJson);
  const answerByQuestionId = new Map<string, unknown>(Object.entries(draftMap));
  const { roundedScore, correctCount, answersToPersist } = await gradeAndBuildPersistence(
    attempt.examId,
    answerByQuestionId,
  );

  const submittedAt = attempt.expiresAt;
  const saved = await saveSubmissionAndMarkSubmitted({
    attemptId: attempt.id,
    score: roundedScore,
    correctCount,
    isOvertime: true,
    submittedAt,
    answers: answersToPersist,
  });

  return {
    finalized: true,
    saved,
    score: roundedScore,
    correctCount,
    submittedAt,
    isOvertime: true,
  };
}

export async function getExamsForStudent(
  studentId: string,
  filters: { gradeId?: number; category?: ExamCategory },
) {
  const examRows = await listPublishedExams(filters);
  const examIds = examRows.map((e) => e.id);
  const [questionCounts, studentAttempts] = await Promise.all([
    countQuestionsByExamIds(examIds),
    listStudentAttemptsForExams(studentId, examIds),
  ]);

  const examById = new Map(examRows.map((e) => [e.id, e]));
  const attemptsByExam = new Map<string, typeof studentAttempts>();

  for (const att of studentAttempts) {
    const exam = examById.get(att.examId);
    if (exam && att.status === 'in_progress' && exam.category !== 'practice') {
      const outcome = await finalizeExpiredTimedAttemptIfNeeded({
        id: att.id,
        examId: att.examId,
        status: att.status,
        examCategory: exam.category,
        expiresAt: att.expiresAt,
        draftAnswersJson: att.draftAnswersJson,
      });
      if (outcome.finalized) {
        att.status = 'submitted';
        att.score = outcome.score;
        att.correctCount = outcome.correctCount;
        att.isOvertime = true;
        att.submittedAt = outcome.submittedAt;
      }
    }

    const list = attemptsByExam.get(att.examId) ?? [];
    list.push(att);
    attemptsByExam.set(att.examId, list);
  }

  return examRows.map((exam) => {
    const attempts = attemptsByExam.get(exam.id) ?? [];
    const activeAttempt = attempts.find(
      (a) =>
        a.status === 'in_progress' &&
        (exam.category === 'practice' || a.expiresAt.getTime() > Date.now()),
    );
    const latestSubmitted = attempts.find((a) => a.status === 'submitted');

    return {
      id: exam.id,
      grade_id: exam.gradeId,
      chapter_id: exam.chapterId,
      category: exam.category,
      title: exam.title,
      duration_minutes: exam.durationMinutes,
      total_points: exam.totalPoints,
      question_count: questionCounts.get(exam.id) ?? 0,
      active_attempt_id: activeAttempt?.id ?? null,
      latest_attempt: latestSubmitted
        ? {
            id: latestSubmitted.id,
            score: latestSubmitted.score,
            max_score: latestSubmitted.maxScore,
            submitted_at: latestSubmitted.submittedAt?.toISOString() ?? null,
          }
        : null,
    };
  });
}

export async function getStudentAttemptHistory(studentId: string) {
  const rows = await listStudentAttemptHistory(studentId, 50);

  const items = [];
  for (const row of rows) {
    let status = row.status;
    let score = row.score;
    let correctCount = row.correctCount;
    let isOvertime = row.isOvertime;
    let submittedAt = row.submittedAt;

    if (status === 'in_progress' && row.examCategory !== 'practice') {
      const outcome = await finalizeExpiredTimedAttemptIfNeeded({
        id: row.id,
        examId: row.examId,
        status,
        examCategory: row.examCategory,
        expiresAt: row.expiresAt,
        draftAnswersJson: row.draftAnswersJson,
      });
      if (outcome.finalized) {
        status = 'submitted';
        score = outcome.score;
        correctCount = outcome.correctCount;
        isOvertime = true;
        submittedAt = outcome.submittedAt;
      }
    }

    items.push({
      attempt_id: row.id,
      exam_id: row.examId,
      exam_title: row.examTitle,
      grade_id: row.examGradeId,
      category: row.examCategory,
      status,
      score,
      max_score: row.maxScore,
      correct_count: correctCount,
      is_overtime: isOvertime,
      started_at: row.startedAt.toISOString(),
      expires_at: row.expiresAt.toISOString(),
      submitted_at: submittedAt ? submittedAt.toISOString() : null,
    });
  }

  return items;
}

export async function startExamAttemptForStudent(student: StudentUserContext, examId: string) {
  const exam = await findPublishedExamById(examId);
  if (!exam) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi hoặc đề thi chưa xuất bản.');
  }

  const publicQuestions = await listPublicQuestionsForExam(exam.id);
  if (publicQuestions.length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Đề thi hiện chưa có câu hỏi nào.');
  }

  const computedMaxScore = Number(
    publicQuestions.reduce((sum, q) => sum + q.points, 0).toFixed(2),
  );
  const maxScore = computedMaxScore > 0 ? computedMaxScore : exam.totalPoints;

  // Atomically reuse an active non-expired in_progress attempt or finalize expired + insert a new one
  const now = new Date();
  const { reused, attempt } = startOrReuseExamAttemptAtomic({
    examId: exam.id,
    examCategory: exam.category,
    durationMinutes: exam.durationMinutes,
    studentId: student.id,
    studentName: student.full_name,
    maxScore,
    now,
    gradeExpired: (gradingQuestions, draftAnswersJson) => {
      const draftMap = sanitizeDraftMap(draftAnswersJson);
      const answerMap = new Map<string, unknown>(Object.entries(draftMap));
      const outcome = gradeQuestionsFromMap(gradingQuestions, answerMap);
      return {
        score: outcome.roundedScore,
        correctCount: outcome.correctCount,
        answers: outcome.answersToPersist,
      };
    },
  });

  return {
    reused,
    data: {
      attempt_id: attempt.id,
      status: attempt.status,
      started_at: attempt.startedAt.toISOString(),
      expires_at: attempt.expiresAt.toISOString(),
      server_now: new Date().toISOString(),
      draft_answers: sanitizeDraftMap(attempt.draftAnswersJson),
      exam: {
        id: exam.id,
        title: exam.title,
        grade_id: exam.gradeId,
        category: exam.category,
        duration_minutes: exam.durationMinutes,
        max_score: attempt.maxScore,
      },
      questions: publicQuestions.map((q) => ({
        id: q.id,
        order_index: q.orderIndex,
        type: q.type,
        difficulty: q.difficulty,
        points: q.points,
        content_json: sanitizePublicQuestionContent(q.type, q.contentJson),
      })),
    },
  };
}

export async function getActiveAttemptForStudent(studentId: string, attemptId: string) {
  const attempt = await findAttemptWithExamById(attemptId);
  if (!attempt) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiên làm bài.');
  }
  if (attempt.studentId !== studentId) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền truy cập phiên làm bài này.');
  }
  if (attempt.status === 'submitted') {
    throw new AppError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Phiên làm bài này đã được nộp.');
  }

  const finalizedOutcome = await finalizeExpiredTimedAttemptIfNeeded(attempt, { graceMs: 0 });
  if (finalizedOutcome.finalized) {
    throw new AppError(
      409,
      'ATTEMPT_ALREADY_SUBMITTED',
      'Phiên làm bài đã hết thời gian và được hệ thống tự động nộp.',
    );
  }

  const publicQuestions = await listPublicQuestionsForExam(attempt.examId);

  return {
    attempt_id: attempt.id,
    status: attempt.status,
    started_at: attempt.startedAt.toISOString(),
    expires_at: attempt.expiresAt.toISOString(),
    server_now: new Date().toISOString(),
    draft_answers: sanitizeDraftMap(attempt.draftAnswersJson),
    exam: {
      id: attempt.examId,
      title: attempt.examTitle,
      grade_id: attempt.examGradeId,
      category: attempt.examCategory,
      duration_minutes: attempt.examDurationMinutes,
      max_score: attempt.maxScore,
    },
    questions: publicQuestions.map((q) => ({
      id: q.id,
      order_index: q.orderIndex,
      type: q.type,
      difficulty: q.difficulty,
      points: q.points,
      content_json: sanitizePublicQuestionContent(q.type, q.contentJson),
    })),
  };
}

export async function saveExamAttemptDraftForStudent(
  studentId: string,
  attemptId: string,
  body: SaveDraftBody,
) {
  const attempt = await findAttemptWithExamById(attemptId);
  if (!attempt) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiên làm bài.');
  }
  if (attempt.studentId !== studentId) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền lưu nháp phiên làm bài này.');
  }
  if (attempt.status === 'submitted') {
    throw new AppError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Phiên làm bài này đã được nộp.');
  }

  // For timed exams, reject draft writes after expiresAt (lazily finalizing first)
  if (attempt.examCategory !== 'practice') {
    const expiredOutcome = await finalizeExpiredTimedAttemptIfNeeded(attempt, { graceMs: 0 });
    if (expiredOutcome.finalized) {
      throw new AppError(
        409,
        'ATTEMPT_ALREADY_SUBMITTED',
        'Đã hết thời gian làm bài. Hệ thống đã tự động khóa và nộp bài làm đã lưu.',
      );
    }
  }

  const publicQuestions = await listPublicQuestionsForExam(attempt.examId);
  const questionById = new Map(publicQuestions.map((q) => [q.id, q]));
  const nextDraft: DraftAnswerMap = sanitizeDraftMap(attempt.draftAnswersJson);

  for (const [qId, rawVal] of Object.entries(body.answers)) {
    const q = questionById.get(qId);
    if (!q) {
      throw new AppError(400, 'VALIDATION_ERROR', `Câu hỏi "${qId}" không thuộc đề thi này.`);
    }

    if (rawVal === null) {
      delete nextDraft[qId];
      continue;
    }

    if (q.type === 'mcq') {
      if (typeof rawVal !== 'string') {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Đáp án câu trắc nghiệm phải là chuỗi ký tự phương án.',
        );
      }
      const normalized = rawVal.trim().toUpperCase();
      if (normalized.length === 0) {
        delete nextDraft[qId];
      } else {
        nextDraft[qId] = normalized;
      }
    } else if (q.type === 'true_false_4') {
      if (typeof rawVal !== 'object' || Array.isArray(rawVal)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Đáp án câu Đúng/Sai phải là đối tượng gồm các mệnh đề boolean (true/false).',
        );
      }
      const allowedIds = new Set(
        Array.isArray(q.contentJson.statements)
          ? q.contentJson.statements
              .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
              .map((s) => String(s.id ?? ''))
          : ['a', 'b', 'c', 'd'],
      );
      const cleanMap: Record<string, boolean> = {};
      for (const [stmtId, boolVal] of Object.entries(rawVal)) {
        if (!allowedIds.has(stmtId)) {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            `Mã mệnh đề "${stmtId}" không hợp lệ cho câu Đúng/Sai.`,
          );
        }
        if (typeof boolVal !== 'boolean') {
          throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Giá trị mỗi mệnh đề Đúng/Sai phải là kiểu boolean.',
          );
        }
        cleanMap[stmtId] = boolVal;
      }
      if (Object.keys(cleanMap).length === 0) {
        delete nextDraft[qId];
      } else {
        nextDraft[qId] = cleanMap;
      }
    } else if (q.type === 'short_calc') {
      if (typeof rawVal !== 'string') {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Đáp án câu trả lời ngắn phải là chuỗi ký tự.',
        );
      }
      if (rawVal.trim().length === 0) {
        delete nextDraft[qId];
      } else {
        nextDraft[qId] = rawVal.slice(0, 64);
      }
    }
  }

  const updated = await updateAttemptDraftAnswers(attempt.id, nextDraft);
  if (!updated) {
    throw new AppError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Phiên làm bài này đã được nộp.');
  }

  return {
    attempt_id: attempt.id,
    saved_at: new Date().toISOString(),
    draft_answers: nextDraft,
  };
}

export async function submitExamAttemptForStudent(
  studentId: string,
  attemptId: string,
  body: SubmitAttemptBody,
) {
  const attempt = await findAttemptWithExamById(attemptId);
  if (!attempt) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiên làm bài.');
  }
  if (attempt.studentId !== studentId) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền nộp phiên làm bài này.');
  }
  if (attempt.status === 'submitted') {
    throw new AppError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Bạn đã nộp bài trước đó.');
  }

  const now = new Date();
  const isTimed = attempt.examCategory !== 'practice';
  // Strict server-authoritative deadline: never accept new/modified body.answers after expiresAt
  const isOvertime = isTimed && now.getTime() > attempt.expiresAt.getTime();

  let answerByQuestionId: Map<string, unknown>;
  let submittedAt: Date;

  if (isOvertime) {
    const draftMap = sanitizeDraftMap(attempt.draftAnswersJson);
    answerByQuestionId = new Map<string, unknown>(Object.entries(draftMap));
    submittedAt = attempt.expiresAt;
  } else {
    answerByQuestionId = new Map(body.answers.map((a) => [a.question_id, a.value]));
    submittedAt = now;
  }

  const { gradingQuestions, roundedScore, correctCount, answersToPersist, results } =
    await gradeAndBuildPersistence(attempt.examId, answerByQuestionId);

  const saved = await saveSubmissionAndMarkSubmitted({
    attemptId: attempt.id,
    score: roundedScore,
    correctCount,
    isOvertime,
    submittedAt,
    answers: answersToPersist,
  });

  if (!saved) {
    throw new AppError(409, 'ATTEMPT_ALREADY_SUBMITTED', 'Bạn đã nộp bài trước đó.');
  }

  return {
    attempt_id: attempt.id,
    exam: {
      id: attempt.examId,
      title: attempt.examTitle,
      grade_id: attempt.examGradeId,
      category: attempt.examCategory,
    },
    score: roundedScore,
    max_score: attempt.maxScore,
    correct_count: correctCount,
    total_questions: gradingQuestions.length,
    started_at: attempt.startedAt.toISOString(),
    submitted_at: submittedAt.toISOString(),
    is_overtime: isOvertime,
    results,
  };
}

export async function getExamAttemptResultForStudent(studentId: string, attemptId: string) {
  let attempt = await findAttemptWithExamById(attemptId);
  if (!attempt) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiên làm bài.');
  }
  if (attempt.studentId !== studentId) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền xem kết quả phiên làm bài này.');
  }

  if (attempt.status === 'in_progress') {
    const outcome = await finalizeExpiredTimedAttemptIfNeeded(attempt);
    if (outcome.finalized) {
      attempt = (await findAttemptWithExamById(attemptId)) ?? attempt;
    }
  }

  if (attempt.status !== 'submitted') {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Chỉ được xem đáp án và lời giải sau khi đã nộp bài.',
    );
  }

  const [gradingQuestions, savedAnswers] = await Promise.all([
    listGradingQuestionsForExam(attempt.examId),
    listAttemptAnswers(attempt.id),
  ]);

  const savedByQuestion = new Map(savedAnswers.map((a) => [a.questionId, a]));

  return {
    attempt_id: attempt.id,
    exam: {
      id: attempt.examId,
      title: attempt.examTitle,
      grade_id: attempt.examGradeId,
      category: attempt.examCategory,
    },
    score: attempt.score ?? 0,
    max_score: attempt.maxScore,
    correct_count: attempt.correctCount,
    total_questions: gradingQuestions.length,
    started_at: attempt.startedAt.toISOString(),
    submitted_at: attempt.submittedAt?.toISOString() ?? null,
    is_overtime: attempt.isOvertime,
    results: gradingQuestions.map((q) => {
      const saved = savedByQuestion.get(q.id);
      return {
        question_id: q.id,
        order_index: q.orderIndex,
        type: q.type,
        points: q.points,
        content_json: sanitizePublicQuestionContent(q.type, q.contentJson),
        submitted_value: saved?.submittedAnswerJson?.value ?? null,
        answer_key_json: q.answerKeyJson,
        explanation_md: q.explanationMd,
        is_correct: saved?.isCorrect ?? false,
        earned_points: saved?.earnedPoints ?? 0,
      };
    }),
  };
}
