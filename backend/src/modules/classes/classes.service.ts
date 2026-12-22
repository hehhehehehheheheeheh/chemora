import { randomInt } from 'node:crypto';
import type { StudentUserContext } from '../../plugins/studentAuth.js';
import { AppError } from '../../utils/errors.js';
import { finalizeExpiredTimedAttemptIfNeeded } from '../student-exams/studentExams.service.js';
import {
  computeExamMaxScoresByExamIds,
  countAssignmentsByClassIds,
  countClassMembers,
  countMembersByClassIds,
  countQuestionsForExam,
  deleteClassAssignmentById,
  deleteClassMember,
  findAttemptById,
  findClassAssignmentWithExam,
  findClassByIdAndInstructor,
  findExamForAssignment,
  findStudentJoinedClassById,
  findSubmissionByAssignmentAndStudent,
  insertClassAssignment,
  insertClassIfCodeFree,
  isStudentMemberOfClass,
  joinClassByCodeAtomic,
  listAssignmentsWithExamByClassIds,
  listAttemptsByIds,
  listClassAssignmentsWithExam,
  listClassesByInstructor,
  listClassesJoinedByStudent,
  listClassMembersWithStudents,
  listStudentSubmissionsByAssignmentIds,
  listSubmissionsByAssignmentIds,
  startOrReuseAssignmentAttemptAtomic,
  updateClassByIdAndInstructor,
  upsertAssignmentFeedback,
  type AssignmentSubmissionRow,
  type AttributedAttemptRow,
  type ClassAssignmentWithExamRow,
  type ClassRow,
} from './classes.repository.js';
import type {
  ArchivedFilter,
  CreateAssignmentBody,
  CreateClassBody,
  UpdateClassBody,
  UpdateFeedbackBody,
} from './classes.schema.js';

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const JOIN_CODE_LENGTH = 6;
const MAX_JOIN_CODE_ATTEMPTS = 16;

export type AssignmentMemberStatus = 'on_time' | 'late' | 'in_progress' | 'pending';

function generateJoinCode(): string {
  let code = '';
  for (let i = 0; i < JOIN_CODE_LENGTH; i += 1) {
    code += JOIN_CODE_ALPHABET[randomInt(0, JOIN_CODE_ALPHABET.length)]!;
  }
  return code;
}

function formatClassSummary(cls: ClassRow, memberCount: number, assignmentCount: number) {
  return {
    id: cls.id,
    grade_id: cls.gradeId,
    name: cls.name,
    description: cls.description,
    join_code: cls.joinCode,
    is_archived: cls.isArchived,
    member_count: memberCount,
    assignment_count: assignmentCount,
    created_at: cls.createdAt.toISOString(),
    updated_at: cls.updatedAt.toISOString(),
  };
}

function resolveAssignmentMaxScore(
  assignment: Pick<ClassAssignmentWithExamRow, 'examId' | 'examTotalPoints'>,
  computedMaxScoreMap: Map<string, number>,
): number {
  const computed = computedMaxScoreMap.get(assignment.examId) ?? 0;
  return computed > 0 ? computed : assignment.examTotalPoints;
}

/**
 * Strictly validates that an attempt belongs to the member, matches the assignment's exam,
 * and was started on or after the assignment was created. Also lazily finalizes expired
 * timed attempts so reports and student dashboards always show authoritative scores.
 */
async function resolveAttributedAttempt(
  assignment: Pick<ClassAssignmentWithExamRow, 'examId' | 'examCategory' | 'createdAt'>,
  studentId: string,
  submission: AssignmentSubmissionRow | undefined,
  attemptById: Map<string, AttributedAttemptRow>,
): Promise<AttributedAttemptRow | null> {
  if (!submission?.attemptId) return null;
  const attempt = attemptById.get(submission.attemptId);
  if (!attempt) return null;

  if (
    attempt.studentId !== studentId ||
    attempt.examId !== assignment.examId ||
    attempt.startedAt.getTime() < assignment.createdAt.getTime()
  ) {
    return null;
  }

  if (attempt.status === 'in_progress' && assignment.examCategory !== 'practice') {
    const outcome = await finalizeExpiredTimedAttemptIfNeeded({
      id: attempt.id,
      examId: attempt.examId,
      status: attempt.status,
      examCategory: assignment.examCategory,
      expiresAt: attempt.expiresAt,
      draftAnswersJson: attempt.draftAnswersJson,
    });
    if (outcome.finalized) {
      attempt.status = 'submitted';
      attempt.score = outcome.score;
      attempt.correctCount = outcome.correctCount;
      attempt.isOvertime = true;
      attempt.submittedAt = outcome.submittedAt;
    }
  }

  return attempt;
}

function evaluateAttemptForAssignment(
  attempt: AttributedAttemptRow | null,
  dueAt: Date | null,
  fallbackMaxScore: number,
): {
  status: AssignmentMemberStatus;
  attempt_id: string | null;
  score: number | null;
  max_score: number;
  started_at: string | null;
  submitted_at: string | null;
  is_late: boolean;
} {
  if (!attempt) {
    return {
      status: 'pending',
      attempt_id: null,
      score: null,
      max_score: fallbackMaxScore,
      started_at: null,
      submitted_at: null,
      is_late: false,
    };
  }

  if (attempt.status === 'submitted') {
    const isLate =
      dueAt !== null &&
      attempt.submittedAt !== null &&
      attempt.submittedAt.getTime() > dueAt.getTime();
    return {
      status: isLate ? 'late' : 'on_time',
      attempt_id: attempt.id,
      score: attempt.score ?? 0,
      max_score: attempt.maxScore,
      started_at: attempt.startedAt.toISOString(),
      submitted_at: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      is_late: isLate,
    };
  }

  return {
    status: 'in_progress',
    attempt_id: attempt.id,
    score: null,
    max_score: attempt.maxScore,
    started_at: attempt.startedAt.toISOString(),
    submitted_at: null,
    is_late: false,
  };
}

// ---------- Admin Service Functions ----------

export function listAdminClasses(instructorId: string, archived: ArchivedFilter) {
  const rows = listClassesByInstructor(instructorId, archived);
  const classIds = rows.map((c) => c.id);
  const memberCounts = countMembersByClassIds(classIds);
  const assignmentCounts = countAssignmentsByClassIds(classIds);

  return rows.map((cls) =>
    formatClassSummary(cls, memberCounts.get(cls.id) ?? 0, assignmentCounts.get(cls.id) ?? 0),
  );
}

export function createAdminClass(instructorId: string, body: CreateClassBody) {
  const now = new Date();

  for (let attempt = 0; attempt < MAX_JOIN_CODE_ATTEMPTS; attempt += 1) {
    const joinCode = generateJoinCode();
    const created = insertClassIfCodeFree({
      instructorId,
      gradeId: body.grade_id,
      name: body.name,
      description: body.description,
      joinCode,
      now,
    });
    if (created) {
      return formatClassSummary(created, 0, 0);
    }
  }

  throw new AppError(
    500,
    'INTERNAL_ERROR',
    'Không thể khởi tạo mã tham gia lớp học duy nhất. Vui lòng thử lại.',
  );
}

export async function getAdminClassDetail(instructorId: string, classId: string) {
  const cls = findClassByIdAndInstructor(classId, instructorId);
  if (!cls) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const members = listClassMembersWithStudents(cls.id);
  const assignments = listClassAssignmentsWithExam(cls.id);

  const assignmentIds = assignments.map((a) => a.id);
  const examIds = Array.from(new Set(assignments.map((a) => a.examId)));
  const maxScoreByExamId = computeExamMaxScoresByExamIds(examIds);

  const submissions = listSubmissionsByAssignmentIds(assignmentIds);
  const memberIdSet = new Set(members.map((m) => m.studentId));
  const submissionByKey = new Map<string, AssignmentSubmissionRow>();
  const attemptIds: string[] = [];

  for (const sub of submissions) {
    if (!memberIdSet.has(sub.studentId)) continue;
    submissionByKey.set(`${sub.assignmentId}:${sub.studentId}`, sub);
    if (sub.attemptId) attemptIds.push(sub.attemptId);
  }

  const attemptById = listAttemptsByIds(Array.from(new Set(attemptIds)));

  const assignmentSummaries = [];
  for (const assignment of assignments) {
    const maxScore = resolveAssignmentMaxScore(assignment, maxScoreByExamId);
    let onTimeCount = 0;
    let lateCount = 0;
    let inProgressCount = 0;
    let pendingCount = 0;
    let scoreSum = 0;

    for (const member of members) {
      const sub = submissionByKey.get(`${assignment.id}:${member.studentId}`);
      const attributed = await resolveAttributedAttempt(
        assignment,
        member.studentId,
        sub,
        attemptById,
      );
      const evaluated = evaluateAttemptForAssignment(attributed, assignment.dueAt, maxScore);
      if (evaluated.status === 'on_time') {
        onTimeCount += 1;
        scoreSum += evaluated.score ?? 0;
      } else if (evaluated.status === 'late') {
        lateCount += 1;
        scoreSum += evaluated.score ?? 0;
      } else if (evaluated.status === 'in_progress') {
        inProgressCount += 1;
      } else {
        pendingCount += 1;
      }
    }

    const submittedCount = onTimeCount + lateCount;
    const avgScore = submittedCount > 0 ? Number((scoreSum / submittedCount).toFixed(2)) : null;

    assignmentSummaries.push({
      id: assignment.id,
      exam_id: assignment.examId,
      exam_title: assignment.examTitle,
      exam_grade_id: assignment.examGradeId,
      exam_category: assignment.examCategory,
      exam_is_published: assignment.examIsPublished,
      title: assignment.title,
      instructions: assignment.instructions,
      due_at: assignment.dueAt ? assignment.dueAt.toISOString() : null,
      created_at: assignment.createdAt.toISOString(),
      stats: {
        total_members: members.length,
        submitted_count: submittedCount,
        on_time_count: onTimeCount,
        late_count: lateCount,
        in_progress_count: inProgressCount,
        pending_count: pendingCount,
        avg_score: avgScore,
        max_score: maxScore,
      },
    });
  }

  return {
    ...formatClassSummary(cls, members.length, assignments.length),
    members: members.map((m) => ({
      student_id: m.studentId,
      full_name: m.fullName,
      username: m.username,
      grade_id: m.gradeId,
      joined_at: m.joinedAt.toISOString(),
    })),
    assignments: assignmentSummaries,
  };
}

export function updateAdminClass(instructorId: string, classId: string, body: UpdateClassBody) {
  const existing = findClassByIdAndInstructor(classId, instructorId);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const patch: {
    name?: string;
    gradeId?: number;
    description?: string | null;
    isArchived?: boolean;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (body.name !== undefined) patch.name = body.name;
  if (body.grade_id !== undefined) patch.gradeId = body.grade_id;
  if (body.description !== undefined) patch.description = body.description;
  if (body.is_archived !== undefined) patch.isArchived = body.is_archived;

  const updated = updateClassByIdAndInstructor(classId, instructorId, patch);
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const memberCount = countMembersByClassIds([updated.id]).get(updated.id) ?? 0;
  const assignmentCount = countAssignmentsByClassIds([updated.id]).get(updated.id) ?? 0;
  return formatClassSummary(updated, memberCount, assignmentCount);
}

export function removeAdminClassMember(instructorId: string, classId: string, studentId: string) {
  const cls = findClassByIdAndInstructor(classId, instructorId);
  if (!cls) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const removed = deleteClassMember(cls.id, studentId);
  if (!removed) {
    throw new AppError(404, 'NOT_FOUND', 'Học sinh này không có trong lớp học.');
  }

  return { removed: true };
}

export function createAdminClassAssignment(
  instructorId: string,
  classId: string,
  body: CreateAssignmentBody,
) {
  const cls = findClassByIdAndInstructor(classId, instructorId);
  if (!cls) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }
  if (cls.isArchived) {
    throw new AppError(409, 'CONFLICT', 'Lớp học đã được lưu trữ, không thể giao bài tập mới.');
  }

  const exam = findExamForAssignment(body.exam_id);
  if (!exam || exam.instructorId !== instructorId) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy đề thi thuộc quyền quản lý của bạn.');
  }
  if (!exam.isPublished) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Chỉ có thể giao đề thi đã được xuất bản.');
  }

  const now = new Date();
  const title = body.title ?? exam.title.slice(0, 200);

  const created = insertClassAssignment({
    classId: cls.id,
    instructorId,
    examId: exam.id,
    title,
    instructions: body.instructions,
    dueAt: body.due_at,
    createdAt: now,
  });

  const totalMembers = countClassMembers(cls.id);
  const { totalPoints } = countQuestionsForExam(exam.id);
  const maxScore = totalPoints > 0 ? totalPoints : exam.totalPoints;

  return {
    id: created.id,
    exam_id: exam.id,
    exam_title: exam.title,
    exam_grade_id: exam.gradeId,
    exam_category: exam.category,
    exam_is_published: exam.isPublished,
    title: created.title,
    instructions: created.instructions,
    due_at: created.dueAt ? created.dueAt.toISOString() : null,
    created_at: created.createdAt.toISOString(),
    stats: {
      total_members: totalMembers,
      submitted_count: 0,
      on_time_count: 0,
      late_count: 0,
      in_progress_count: 0,
      pending_count: totalMembers,
      avg_score: null,
      max_score: maxScore,
    },
  };
}

export function deleteAdminClassAssignment(
  instructorId: string,
  classId: string,
  assignmentId: string,
) {
  const cls = findClassByIdAndInstructor(classId, instructorId);
  if (!cls) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const deleted = deleteClassAssignmentById(cls.id, assignmentId, instructorId);
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài tập trong lớp học này.');
  }

  return { deleted: true };
}

export async function getAdminAssignmentReport(
  instructorId: string,
  classId: string,
  assignmentId: string,
) {
  const cls = findClassByIdAndInstructor(classId, instructorId);
  if (!cls) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const assignment = findClassAssignmentWithExam(cls.id, assignmentId);
  if (!assignment || assignment.instructorId !== instructorId) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài tập trong lớp học này.');
  }

  const members = listClassMembersWithStudents(cls.id);
  const maxScoreMap = computeExamMaxScoresByExamIds([assignment.examId]);
  const assignmentMaxScore = resolveAssignmentMaxScore(assignment, maxScoreMap);

  const submissions = listSubmissionsByAssignmentIds([assignment.id]);
  const memberIdSet = new Set(members.map((m) => m.studentId));
  const submissionByStudentId = new Map<string, AssignmentSubmissionRow>();
  const attemptIds: string[] = [];

  for (const sub of submissions) {
    if (!memberIdSet.has(sub.studentId)) continue;
    submissionByStudentId.set(sub.studentId, sub);
    if (sub.attemptId) attemptIds.push(sub.attemptId);
  }

  const attemptById = listAttemptsByIds(Array.from(new Set(attemptIds)));

  let onTimeCount = 0;
  let lateCount = 0;
  let inProgressCount = 0;
  let pendingCount = 0;
  let scoreSum = 0;

  const rows = [];
  for (const member of members) {
    const sub = submissionByStudentId.get(member.studentId);
    const attributed = await resolveAttributedAttempt(
      assignment,
      member.studentId,
      sub,
      attemptById,
    );
    const evaluated = evaluateAttemptForAssignment(
      attributed,
      assignment.dueAt,
      assignmentMaxScore,
    );

    if (evaluated.status === 'on_time') {
      onTimeCount += 1;
      scoreSum += evaluated.score ?? 0;
    } else if (evaluated.status === 'late') {
      lateCount += 1;
      scoreSum += evaluated.score ?? 0;
    } else if (evaluated.status === 'in_progress') {
      inProgressCount += 1;
    } else {
      pendingCount += 1;
    }

    rows.push({
      student_id: member.studentId,
      full_name: member.fullName,
      username: member.username,
      status: evaluated.status,
      attempt_id: evaluated.attempt_id,
      score: evaluated.score,
      max_score: evaluated.max_score,
      started_at: evaluated.started_at,
      submitted_at: evaluated.submitted_at,
      is_late: evaluated.is_late,
      teacher_feedback: sub?.teacherFeedback ?? null,
      feedback_updated_at: sub?.feedbackUpdatedAt ? sub.feedbackUpdatedAt.toISOString() : null,
    });
  }

  const submittedCount = onTimeCount + lateCount;
  const avgScore = submittedCount > 0 ? Number((scoreSum / submittedCount).toFixed(2)) : null;

  return {
    class_info: {
      id: cls.id,
      name: cls.name,
      grade_id: cls.gradeId,
    },
    assignment: {
      id: assignment.id,
      title: assignment.title,
      exam_id: assignment.examId,
      exam_title: assignment.examTitle,
      instructions: assignment.instructions,
      due_at: assignment.dueAt ? assignment.dueAt.toISOString() : null,
      created_at: assignment.createdAt.toISOString(),
      max_score: assignmentMaxScore,
    },
    summary: {
      total_members: members.length,
      submitted_count: submittedCount,
      on_time_count: onTimeCount,
      late_count: lateCount,
      in_progress_count: inProgressCount,
      pending_count: pendingCount,
      avg_score: avgScore,
    },
    rows,
  };
}

export function updateAdminAssignmentFeedback(
  instructorId: string,
  classId: string,
  assignmentId: string,
  studentId: string,
  body: UpdateFeedbackBody,
) {
  const cls = findClassByIdAndInstructor(classId, instructorId);
  if (!cls) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học.');
  }

  const assignment = findClassAssignmentWithExam(cls.id, assignmentId);
  if (!assignment || assignment.instructorId !== instructorId) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài tập trong lớp học này.');
  }

  if (!isStudentMemberOfClass(cls.id, studentId)) {
    throw new AppError(404, 'NOT_FOUND', 'Học sinh này không phải là thành viên của lớp học.');
  }

  const saved = upsertAssignmentFeedback({
    assignmentId: assignment.id,
    studentId,
    feedback: body.feedback,
    now: new Date(),
  });

  return {
    student_id: saved.studentId,
    teacher_feedback: saved.teacherFeedback,
    feedback_updated_at: saved.feedbackUpdatedAt ? saved.feedbackUpdatedAt.toISOString() : null,
  };
}

// ---------- Student Service Functions ----------

export async function listStudentClasses(studentId: string) {
  const joinedClasses = listClassesJoinedByStudent(studentId);
  if (joinedClasses.length === 0) return [];

  const classIds = joinedClasses.map((c) => c.id);
  const allAssignments = listAssignmentsWithExamByClassIds(classIds);
  const assignmentIds = allAssignments.map((a) => a.id);

  const studentSubs = listStudentSubmissionsByAssignmentIds(studentId, assignmentIds);
  const subByAssignmentId = new Map<string, AssignmentSubmissionRow>();
  const attemptIds: string[] = [];

  for (const sub of studentSubs) {
    subByAssignmentId.set(sub.assignmentId, sub);
    if (sub.attemptId) attemptIds.push(sub.attemptId);
  }

  const attemptById = listAttemptsByIds(Array.from(new Set(attemptIds)));

  const assignmentCountByClass = new Map<string, number>();
  const pendingCountByClass = new Map<string, number>();

  for (const assignment of allAssignments) {
    assignmentCountByClass.set(
      assignment.classId,
      (assignmentCountByClass.get(assignment.classId) ?? 0) + 1,
    );

    const sub = subByAssignmentId.get(assignment.id);
    const attributed = await resolveAttributedAttempt(assignment, studentId, sub, attemptById);
    const isSubmitted = attributed !== null && attributed.status === 'submitted';

    if (!isSubmitted) {
      pendingCountByClass.set(
        assignment.classId,
        (pendingCountByClass.get(assignment.classId) ?? 0) + 1,
      );
    }
  }

  return joinedClasses.map((cls) => ({
    id: cls.id,
    grade_id: cls.gradeId,
    name: cls.name,
    description: cls.description,
    instructor_name: cls.instructorName,
    is_archived: cls.isArchived,
    joined_at: cls.joinedAt.toISOString(),
    assignment_count: assignmentCountByClass.get(cls.id) ?? 0,
    pending_count: pendingCountByClass.get(cls.id) ?? 0,
  }));
}

export function joinClassForStudent(studentId: string, joinCode: string) {
  const result = joinClassByCodeAtomic(studentId, joinCode, new Date());

  if (result.outcome === 'not_found') {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học với mã này.');
  }
  if (result.outcome === 'archived') {
    throw new AppError(409, 'CONFLICT', 'Lớp học này đã được lưu trữ, không thể tham gia mới.');
  }

  return {
    statusCode: result.alreadyJoined ? 200 : 201,
    data: {
      class_id: result.classId,
      name: result.name,
      already_joined: result.alreadyJoined,
    },
  };
}

export async function getStudentClassDetail(studentId: string, classId: string) {
  const joined = findStudentJoinedClassById(classId, studentId);
  if (!joined) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học hoặc bạn chưa tham gia lớp này.');
  }

  const assignments = listClassAssignmentsWithExam(joined.id);
  const assignmentIds = assignments.map((a) => a.id);
  const examIds = Array.from(new Set(assignments.map((a) => a.examId)));
  const maxScoreByExamId = computeExamMaxScoresByExamIds(examIds);

  // STRICT PRIVACY: load ONLY this student's own submission & feedback rows
  const studentSubs = listStudentSubmissionsByAssignmentIds(studentId, assignmentIds);
  const subByAssignmentId = new Map<string, AssignmentSubmissionRow>();
  const attemptIds: string[] = [];

  for (const sub of studentSubs) {
    subByAssignmentId.set(sub.assignmentId, sub);
    if (sub.attemptId) attemptIds.push(sub.attemptId);
  }

  const attemptById = listAttemptsByIds(Array.from(new Set(attemptIds)));

  const assignmentItems = [];
  for (const assignment of assignments) {
    const sub = subByAssignmentId.get(assignment.id);
    const maxScore = resolveAssignmentMaxScore(assignment, maxScoreByExamId);
    const attributed = await resolveAttributedAttempt(assignment, studentId, sub, attemptById);
    const evaluated = evaluateAttemptForAssignment(attributed, assignment.dueAt, maxScore);

    assignmentItems.push({
      id: assignment.id,
      exam_id: assignment.examId,
      exam_title: assignment.examTitle,
      exam_category: assignment.examCategory,
      duration_minutes: assignment.examDurationMinutes,
      total_points: assignment.examTotalPoints,
      exam_is_published: assignment.examIsPublished,
      title: assignment.title,
      instructions: assignment.instructions,
      due_at: assignment.dueAt ? assignment.dueAt.toISOString() : null,
      created_at: assignment.createdAt.toISOString(),
      status: evaluated.status,
      attempt_id: evaluated.attempt_id,
      score: evaluated.score,
      max_score: evaluated.max_score,
      submitted_at: evaluated.submitted_at,
      is_late: evaluated.is_late,
      teacher_feedback: sub?.teacherFeedback ?? null,
      feedback_updated_at: sub?.feedbackUpdatedAt ? sub.feedbackUpdatedAt.toISOString() : null,
    });
  }

  return {
    id: joined.id,
    grade_id: joined.gradeId,
    name: joined.name,
    description: joined.description,
    instructor_name: joined.instructorName,
    is_archived: joined.isArchived,
    joined_at: joined.joinedAt.toISOString(),
    assignments: assignmentItems,
  };
}

export async function startAssignmentAttemptForStudent(
  student: StudentUserContext,
  classId: string,
  assignmentId: string,
) {
  const joined = findStudentJoinedClassById(classId, student.id);
  if (!joined) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lớp học hoặc bạn chưa tham gia lớp này.');
  }
  if (joined.isArchived) {
    throw new AppError(
      409,
      'CONFLICT',
      'Lớp học đã được lưu trữ, không thể bắt đầu bài tập trong lớp này.',
    );
  }

  const assignment = findClassAssignmentWithExam(joined.id, assignmentId);
  if (!assignment) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài tập trong lớp học này.');
  }

  if (!assignment.examIsPublished) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Đề thi gắn với bài tập này hiện chưa được xuất bản.',
    );
  }

  const { count: questionCount, totalPoints } = countQuestionsForExam(assignment.examId);
  if (questionCount === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Đề thi hiện chưa có câu hỏi nào.');
  }
  const maxScore = totalPoints > 0 ? totalPoints : assignment.examTotalPoints;

  // Pre-finalize any expired timed attempt already linked to this assignment
  const existingSub = findSubmissionByAssignmentAndStudent(assignment.id, student.id);
  if (existingSub?.attemptId) {
    const linked = findAttemptById(existingSub.attemptId);
    if (
      linked &&
      linked.studentId === student.id &&
      linked.examId === assignment.examId &&
      linked.startedAt.getTime() >= assignment.createdAt.getTime() &&
      linked.status === 'in_progress' &&
      assignment.examCategory !== 'practice'
    ) {
      await finalizeExpiredTimedAttemptIfNeeded({
        id: linked.id,
        examId: linked.examId,
        status: linked.status,
        examCategory: assignment.examCategory,
        expiresAt: linked.expiresAt,
        draftAnswersJson: linked.draftAnswersJson,
      });
    }
  }

  const result = startOrReuseAssignmentAttemptAtomic({
    assignmentId: assignment.id,
    assignmentCreatedAt: assignment.createdAt,
    examId: assignment.examId,
    examCategory: assignment.examCategory,
    durationMinutes: assignment.examDurationMinutes,
    maxScore,
    studentId: student.id,
    studentName: student.full_name,
    now: new Date(),
  });

  if (result.kind === 'needs_finalize') {
    await finalizeExpiredTimedAttemptIfNeeded({
      id: result.attempt.id,
      examId: result.attempt.examId,
      status: result.attempt.status,
      examCategory: assignment.examCategory,
      expiresAt: result.attempt.expiresAt,
      draftAnswersJson: result.attempt.draftAnswersJson,
    });
    return {
      statusCode: 200,
      data: {
        already_submitted: true,
        attempt_id: result.attempt.id,
        exam_id: assignment.examId,
        resumed: false,
      },
    };
  }

  if (result.kind === 'already_submitted') {
    return {
      statusCode: 200,
      data: {
        already_submitted: true,
        attempt_id: result.attemptId,
        exam_id: assignment.examId,
        resumed: false,
      },
    };
  }

  if (result.kind === 'resumed') {
    return {
      statusCode: 200,
      data: {
        already_submitted: false,
        attempt_id: result.attemptId,
        exam_id: assignment.examId,
        resumed: true,
      },
    };
  }

  return {
    statusCode: 201,
    data: {
      already_submitted: false,
      attempt_id: result.attemptId,
      exam_id: assignment.examId,
      resumed: false,
    },
  };
}
