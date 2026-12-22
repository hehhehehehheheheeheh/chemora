import type { ExamCategory } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import { finalizeExpiredTimedAttemptIfNeeded } from '../student-exams/studentExams.service.js';
import {
  createInstructorExamAtomic,
  duplicateInstructorExamAtomic,
  findInstructorExamDetail,
  findInstructorExamWithAttempts,
  listInstructorExams,
  normalizeQuestionInput,
  setInstructorExamPublishAtomic,
  updateInstructorExamAtomic,
} from './adminExams.repository.js';
import type { UpsertAdminExamBody } from './adminExams.schema.js';

function formatExamDetail(detail: NonNullable<ReturnType<typeof findInstructorExamDetail>>) {
  return {
    id: detail.id,
    grade_id: detail.gradeId,
    chapter_id: detail.chapterId,
    category: detail.category,
    title: detail.title,
    duration_minutes: detail.durationMinutes,
    total_points: detail.totalPoints,
    shuffle_questions: detail.shuffleQuestions,
    is_published: detail.isPublished,
    question_count: detail.questionCount,
    attempt_count: detail.attemptCount,
    submitted_count: detail.submittedCount,
    is_locked: detail.isLocked,
    questions: detail.questions.map((q) => ({
      id: q.id,
      order_index: q.orderIndex,
      type: q.type,
      difficulty: q.difficulty,
      points: q.points,
      topic: q.tags?.[0] ?? null,
      bank_item_id: q.bankItemId ?? null,
      content_json: q.contentJson,
      answer_key_json: q.answerKeyJson,
      explanation_md: q.explanationMd,
    })),
  };
}

export function getExamsForAdmin(
  instructorId: string,
  filters: { gradeId?: number; category?: ExamCategory; status: 'all' | 'published' | 'draft' },
) {
  const rows = listInstructorExams(instructorId, filters);
  return rows.map((e) => ({
    id: e.id,
    grade_id: e.gradeId,
    chapter_id: e.chapterId,
    category: e.category,
    title: e.title,
    duration_minutes: e.durationMinutes,
    total_points: e.totalPoints,
    shuffle_questions: e.shuffleQuestions,
    is_published: e.isPublished,
    question_count: e.questionCount,
    attempt_count: e.attemptCount,
    submitted_count: e.submittedCount,
    is_locked: e.isLocked,
  }));
}

export function getExamDetailForAdmin(instructorId: string, examId: string) {
  const detail = findInstructorExamDetail(instructorId, examId);
  if (!detail) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.');
  }
  return formatExamDetail(detail);
}

export function createExamForAdmin(instructorId: string, body: UpsertAdminExamBody) {
  const normalizedQuestions = body.questions.map(normalizeQuestionInput);
  const totalPoints = Number(
    normalizedQuestions.reduce((sum, q) => sum + q.points, 0).toFixed(2),
  );

  const txResult = createInstructorExamAtomic(instructorId, {
    gradeId: body.grade_id,
    chapterId: body.chapter_id,
    category: body.category,
    title: body.title,
    durationMinutes: body.duration_minutes,
    totalPoints,
    shuffleQuestions: body.shuffle_questions,
    isPublished: body.is_published,
    questions: normalizedQuestions,
  });

  if (txResult.status === 'invalid_chapter') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Chương học không tồn tại hoặc không thuộc quyền quản lý của bạn.',
    );
  }

  return getExamDetailForAdmin(instructorId, txResult.examId);
}

export function updateExamForAdmin(
  instructorId: string,
  examId: string,
  body: UpsertAdminExamBody,
) {
  const normalizedQuestions = body.questions.map(normalizeQuestionInput);
  const totalPoints = Number(
    normalizedQuestions.reduce((sum, q) => sum + q.points, 0).toFixed(2),
  );

  const txResult = updateInstructorExamAtomic(instructorId, examId, {
    gradeId: body.grade_id,
    chapterId: body.chapter_id,
    category: body.category,
    title: body.title,
    durationMinutes: body.duration_minutes,
    totalPoints,
    shuffleQuestions: body.shuffle_questions,
    isPublished: body.is_published,
    questions: normalizedQuestions,
  });

  if (txResult.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.');
  }
  if (txResult.status === 'locked') {
    throw new AppError(
      409,
      'CONFLICT',
      'Đề thi đã xuất bản hoặc đã có học sinh làm bài nên không thể chỉnh sửa trực tiếp. Vui lòng nhân bản thành bản nháp mới để chỉnh sửa.',
    );
  }
  if (txResult.status === 'invalid_chapter') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Chương học không tồn tại hoặc không thuộc quyền quản lý của bạn.',
    );
  }

  return getExamDetailForAdmin(instructorId, txResult.examId);
}

export function duplicateExamForAdmin(instructorId: string, examId: string) {
  const newExamId = duplicateInstructorExamAtomic(instructorId, examId);
  if (!newExamId) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.');
  }
  return getExamDetailForAdmin(instructorId, newExamId);
}

export function publishExamForAdmin(
  instructorId: string,
  examId: string,
  isPublished: boolean,
) {
  const txResult = setInstructorExamPublishAtomic(instructorId, examId, isPublished);
  if (txResult.status === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.');
  }
  if (txResult.status === 'empty_exam') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Không thể xuất bản đề thi trống. Vui lòng thêm ít nhất 1 câu hỏi trước.',
    );
  }

  const detail = findInstructorExamDetail(instructorId, examId);
  if (!detail) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi.');
  }
  return {
    id: detail.id,
    grade_id: detail.gradeId,
    chapter_id: detail.chapterId,
    category: detail.category,
    title: detail.title,
    duration_minutes: detail.durationMinutes,
    total_points: detail.totalPoints,
    shuffle_questions: detail.shuffleQuestions,
    is_published: detail.isPublished,
    question_count: detail.questionCount,
    attempt_count: detail.attemptCount,
    submitted_count: detail.submittedCount,
    is_locked: detail.isLocked,
  };
}

export async function getExamResultsForAdmin(instructorId: string, examId: string) {
  const data = findInstructorExamWithAttempts(instructorId, examId);
  if (!data) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.');
  }

  for (const att of data.attempts) {
    if (att.status === 'in_progress' && data.exam.category !== 'practice') {
      const outcome = await finalizeExpiredTimedAttemptIfNeeded({
        id: att.attemptId,
        examId: data.exam.id,
        status: att.status,
        examCategory: data.exam.category,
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
  }

  const submitted = data.attempts.filter((a) => a.status === 'submitted');
  const submittedCount = submitted.length;
  const totalAttempts = data.attempts.length;

  let avgScore = 0;
  let maxScore = 0;
  let passRate = 0;

  if (submittedCount > 0) {
    let sum = 0;
    let passed = 0;
    for (const a of submitted) {
      const s = a.score ?? 0;
      sum += s;
      if (s > maxScore) maxScore = s;
      const threshold = a.maxScore > 0 ? a.maxScore * 0.5 : 0;
      if (s >= threshold) passed += 1;
    }
    avgScore = Number((sum / submittedCount).toFixed(2));
    maxScore = Number(maxScore.toFixed(2));
    passRate = Number(((passed / submittedCount) * 100).toFixed(1));
  }

  return {
    exam: {
      id: data.exam.id,
      title: data.exam.title,
      grade_id: data.exam.gradeId,
      category: data.exam.category,
      duration_minutes: data.exam.durationMinutes,
      total_points: data.exam.totalPoints,
      is_published: data.exam.isPublished,
    },
    summary: {
      total_attempts: totalAttempts,
      submitted_count: submittedCount,
      avg_score: avgScore,
      max_score: maxScore,
      pass_rate: passRate,
    },
    attempts: data.attempts.map((a) => ({
      attempt_id: a.attemptId,
      student_name: a.studentName?.trim() || 'Học sinh',
      status: a.status,
      score: a.score,
      max_score: a.maxScore,
      correct_count: a.correctCount,
      is_overtime: a.isOvertime,
      started_at: a.startedAt.toISOString(),
      submitted_at: a.submittedAt ? a.submittedAt.toISOString() : null,
    })),
  };
}
