import { and, asc, count, desc, eq, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  chapters,
  examQuestions,
  exams,
  lessons,
  questions,
  siteSettings,
  studentSessions,
  students,
  systemAuditLogs,
  teacherSessions,
  teachers,
} from '../../db/schema.js';
import type { CreateAdminBody } from './owner.schema.js';

const ADMIN_PUBLIC_FIELDS = {
  id: teachers.id,
  username: teachers.username,
  email: teachers.email,
  full_name: teachers.fullName,
  role: teachers.role,
  is_active: teachers.isActive,
  pending_review: teachers.pendingReview,
  created_at: teachers.createdAt,
};

const STUDENT_PUBLIC_FIELDS = {
  id: students.id,
  username: students.username,
  email: students.email,
  full_name: students.fullName,
  grade_id: students.gradeId,
  is_active: students.isActive,
  created_at: students.createdAt,
};

export interface AuditActor {
  id: string;
  username: string | null;
}

export function writeAuditLog(input: {
  actor: AuditActor;
  action: string;
  targetKind: string;
  targetId?: string | null;
  summary: string;
}) {
  db.insert(systemAuditLogs)
    .values({
      actorId: input.actor.id,
      actorUsername: input.actor.username,
      action: input.action,
      targetKind: input.targetKind,
      targetId: input.targetId ?? null,
      summary: input.summary,
    })
    .run();
}

export function getOwnerOverviewCounts() {
  const activeAdmins =
    db
      .select({ value: count() })
      .from(teachers)
      .where(and(eq(teachers.role, 'admin'), eq(teachers.isActive, true)))
      .get()?.value ?? 0;

  const lockedAdmins =
    db
      .select({ value: count() })
      .from(teachers)
      .where(and(eq(teachers.role, 'admin'), eq(teachers.isActive, false)))
      .get()?.value ?? 0;

  const pendingReviewAdmins =
    db
      .select({ value: count() })
      .from(teachers)
      .where(and(eq(teachers.role, 'admin'), eq(teachers.pendingReview, true)))
      .get()?.value ?? 0;

  const activeStudents =
    db
      .select({ value: count() })
      .from(students)
      .where(eq(students.isActive, true))
      .get()?.value ?? 0;

  const lockedStudents =
    db
      .select({ value: count() })
      .from(students)
      .where(eq(students.isActive, false))
      .get()?.value ?? 0;

  const unassignedChapters =
    db
      .select({ value: count() })
      .from(chapters)
      .where(isNull(chapters.instructorId))
      .get()?.value ?? 0;

  const unassignedExams =
    db
      .select({ value: count() })
      .from(exams)
      .where(isNull(exams.instructorId))
      .get()?.value ?? 0;

  return {
    active_admins: activeAdmins,
    locked_admins: lockedAdmins,
    pending_review_admins: pendingReviewAdmins,
    active_students: activeStudents,
    locked_students: lockedStudents,
    unassigned_chapters: unassignedChapters,
    unassigned_exams: unassignedExams,
  };
}

export function listAdminAccounts(page: number, size: number) {
  return db
    .select(ADMIN_PUBLIC_FIELDS)
    .from(teachers)
    .where(eq(teachers.role, 'admin'))
    .orderBy(desc(teachers.pendingReview), desc(teachers.createdAt), desc(teachers.id))
    .limit(size + 1)
    .offset((page - 1) * size)
    .all();
}

export function createAdminAccountAtomic(
  input: Omit<CreateAdminBody, 'password' | 'role'>,
  passwordHash: string,
  actor: AuditActor,
) {
  return db.transaction(
    (tx) => {
      const studentConflict = tx
        .select({ id: students.id })
        .from(students)
        .where(or(eq(students.email, input.email), eq(students.username, input.username)))
        .get();
      if (studentConflict) return null;

      const created = tx
        .insert(teachers)
        .values({
          username: input.username,
          email: input.email,
          fullName: input.full_name,
          role: 'admin',
          isActive: input.is_active,
          mustChangePassword: true,
          pendingReview: false,
          passwordHash,
        })
        .onConflictDoNothing()
        .returning(ADMIN_PUBLIC_FIELDS)
        .get();

      if (!created) return null;

      tx.insert(systemAuditLogs)
        .values({
          actorId: actor.id,
          actorUsername: actor.username,
          action: 'admin.created',
          targetKind: 'admin',
          targetId: created.id,
          summary: `Cấp tài khoản Admin (giáo viên) @${created.username ?? created.email}`,
        })
        .run();

      return created;
    },
    { behavior: 'immediate' },
  );
}

export function setAdminAccountStatusAtomic(id: string, isActive: boolean, actor: AuditActor) {
  return db.transaction(
    (tx) => {
      const existing = tx
        .select({
          id: teachers.id,
          username: teachers.username,
          email: teachers.email,
          pendingReview: teachers.pendingReview,
        })
        .from(teachers)
        .where(and(eq(teachers.id, id), eq(teachers.role, 'admin')))
        .get();

      if (!existing) return null;

      const updated = tx
        .update(teachers)
        .set({
          isActive,
          ...(isActive ? { pendingReview: false } : {}),
        })
        .where(and(eq(teachers.id, id), eq(teachers.role, 'admin')))
        .returning(ADMIN_PUBLIC_FIELDS)
        .get();

      if (!updated) return null;

      if (!isActive) {
        tx.delete(teacherSessions).where(eq(teacherSessions.teacherId, id)).run();
      }

      const label = existing.username ? `@${existing.username}` : existing.email;
      const summary = isActive
        ? existing.pendingReview
          ? `Duyệt và kích hoạt tài khoản Admin ${label} (chuyển từ biên tập viên cũ)`
          : `Mở khóa tài khoản Admin ${label}`
        : `Khóa tài khoản Admin ${label} và thu hồi phiên`;

      tx.insert(systemAuditLogs)
        .values({
          actorId: actor.id,
          actorUsername: actor.username,
          action: isActive ? 'admin.activated' : 'admin.deactivated',
          targetKind: 'admin',
          targetId: updated.id,
          summary,
        })
        .run();

      return updated;
    },
    { behavior: 'immediate' },
  );
}

export function listStudentAccounts(page: number, size: number) {
  return db
    .select(STUDENT_PUBLIC_FIELDS)
    .from(students)
    .orderBy(desc(students.createdAt), desc(students.id))
    .limit(size + 1)
    .offset((page - 1) * size)
    .all();
}

export function setStudentAccountStatusAtomic(id: string, isActive: boolean, actor: AuditActor) {
  return db.transaction(
    (tx) => {
      const updated = tx
        .update(students)
        .set({ isActive })
        .where(eq(students.id, id))
        .returning(STUDENT_PUBLIC_FIELDS)
        .get();

      if (!updated) return null;

      if (!isActive) {
        tx.delete(studentSessions).where(eq(studentSessions.studentId, id)).run();
      }

      const label = updated.username ? `@${updated.username}` : updated.email;
      tx.insert(systemAuditLogs)
        .values({
          actorId: actor.id,
          actorUsername: actor.username,
          action: isActive ? 'student.activated' : 'student.deactivated',
          targetKind: 'student',
          targetId: updated.id,
          summary: isActive
            ? `Mở khóa tài khoản học sinh ${label}`
            : `Khóa tài khoản học sinh ${label} và thu hồi phiên`,
        })
        .run();

      return updated;
    },
    { behavior: 'immediate' },
  );
}

export function listUnassignedLegacyContent() {
  const legacyChapters = db
    .select({
      id: chapters.id,
      grade_id: chapters.gradeId,
      order_index: chapters.orderIndex,
      title: chapters.title,
      is_published: chapters.isPublished,
    })
    .from(chapters)
    .where(isNull(chapters.instructorId))
    .orderBy(asc(chapters.gradeId), asc(chapters.orderIndex))
    .all();

  const unassignedLessonRows = db
    .select({ chapterId: lessons.chapterId })
    .from(lessons)
    .where(isNull(lessons.instructorId))
    .all();

  const lessonCountByChapter = new Map<string, number>();
  for (const row of unassignedLessonRows) {
    lessonCountByChapter.set(row.chapterId, (lessonCountByChapter.get(row.chapterId) ?? 0) + 1);
  }

  const legacyExams = db
    .select({
      id: exams.id,
      grade_id: exams.gradeId,
      category: exams.category,
      title: exams.title,
      is_published: exams.isPublished,
    })
    .from(exams)
    .where(isNull(exams.instructorId))
    .orderBy(asc(exams.gradeId), asc(exams.title))
    .all();

  const activeAdmins = db
    .select({
      id: teachers.id,
      username: teachers.username,
      full_name: teachers.fullName,
    })
    .from(teachers)
    .where(
      and(eq(teachers.role, 'admin'), eq(teachers.isActive, true), eq(teachers.pendingReview, false)),
    )
    .orderBy(asc(teachers.fullName))
    .all();

  return {
    chapters: legacyChapters.map((ch) => ({
      ...ch,
      unassigned_lesson_count: lessonCountByChapter.get(ch.id) ?? 0,
    })),
    exams: legacyExams,
    active_admins: activeAdmins,
  };
}

export type AssignLegacyResult =
  | { status: 'assigned'; kind: 'chapter' | 'exam'; id: string; instructor_id: string; assigned_lessons: number }
  | { status: 'invalid_instructor' }
  | { status: 'not_found' }
  | { status: 'already_assigned' };

export function assignLegacyContentAtomic(
  kind: 'chapter' | 'exam',
  id: string,
  instructorId: string,
  actor: AuditActor,
): AssignLegacyResult {
  return db.transaction(
    (tx): AssignLegacyResult => {
      const targetAdmin = tx
        .select({ id: teachers.id, username: teachers.username, fullName: teachers.fullName })
        .from(teachers)
        .where(
          and(
            eq(teachers.id, instructorId),
            eq(teachers.role, 'admin'),
            eq(teachers.isActive, true),
            eq(teachers.pendingReview, false),
          ),
        )
        .get();

      if (!targetAdmin) {
        return { status: 'invalid_instructor' };
      }

      const adminLabel = targetAdmin.username ? `@${targetAdmin.username}` : targetAdmin.fullName;

      if (kind === 'chapter') {
        const chapter = tx
          .select({ id: chapters.id, title: chapters.title, instructorId: chapters.instructorId })
          .from(chapters)
          .where(eq(chapters.id, id))
          .get();

        if (!chapter) return { status: 'not_found' };
        if (chapter.instructorId !== null) return { status: 'already_assigned' };

        const updatedChapter = tx
          .update(chapters)
          .set({ instructorId })
          .where(and(eq(chapters.id, id), isNull(chapters.instructorId)))
          .run();

        if (updatedChapter.changes === 0) return { status: 'already_assigned' };

        const updatedLessons = tx
          .update(lessons)
          .set({ instructorId })
          .where(and(eq(lessons.chapterId, id), isNull(lessons.instructorId)))
          .run();

        tx.insert(systemAuditLogs)
          .values({
            actorId: actor.id,
            actorUsername: actor.username,
            action: 'legacy.chapter_assigned',
            targetKind: 'chapter',
            targetId: chapter.id,
            summary: `Phân công chương cũ "${chapter.title}" (${updatedLessons.changes} bài học) cho ${adminLabel}`,
          })
          .run();

        return {
          status: 'assigned',
          kind: 'chapter',
          id: chapter.id,
          instructor_id: instructorId,
          assigned_lessons: updatedLessons.changes,
        };
      }

      const exam = tx
        .select({ id: exams.id, title: exams.title, instructorId: exams.instructorId })
        .from(exams)
        .where(eq(exams.id, id))
        .get();

      if (!exam) return { status: 'not_found' };
      if (exam.instructorId !== null) return { status: 'already_assigned' };

      const updatedExam = tx
        .update(exams)
        .set({ instructorId })
        .where(and(eq(exams.id, id), isNull(exams.instructorId)))
        .run();

      if (updatedExam.changes === 0) return { status: 'already_assigned' };

      const linkedQuestionIds = tx
        .select({ questionId: examQuestions.questionId })
        .from(examQuestions)
        .where(eq(examQuestions.examId, id))
        .all()
        .map((row) => row.questionId);

      if (linkedQuestionIds.length > 0) {
        tx.update(questions)
          .set({ instructorId })
          .where(and(inArray(questions.id, linkedQuestionIds), isNull(questions.instructorId)))
          .run();
      }

      tx.insert(systemAuditLogs)
        .values({
          actorId: actor.id,
          actorUsername: actor.username,
          action: 'legacy.exam_assigned',
          targetKind: 'exam',
          targetId: exam.id,
          summary: `Phân công đề thi cũ "${exam.title}" cho ${adminLabel}`,
        })
        .run();

      return {
        status: 'assigned',
        kind: 'exam',
        id: exam.id,
        instructor_id: instructorId,
        assigned_lessons: 0,
      };
    },
    { behavior: 'immediate' },
  );
}

export function getOwnerSettingsRecord(): { allow_student_registration: boolean } {
  const row = db
    .select({ valueJson: siteSettings.valueJson })
    .from(siteSettings)
    .where(eq(siteSettings.key, 'allow_student_registration'))
    .get();
  return {
    allow_student_registration: row ? row.valueJson?.enabled !== false : true,
  };
}

export function updateOwnerSettingsAtomic(
  allowStudentRegistration: boolean,
  actor: AuditActor,
): { allow_student_registration: boolean } {
  return db.transaction(
    (tx) => {
      const now = new Date();
      tx.insert(siteSettings)
        .values({
          key: 'allow_student_registration',
          valueJson: { enabled: allowStudentRegistration },
          updatedBy: actor.id,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: siteSettings.key,
          set: {
            valueJson: { enabled: allowStudentRegistration },
            updatedBy: actor.id,
            updatedAt: now,
          },
        })
        .run();

      tx.insert(systemAuditLogs)
        .values({
          actorId: actor.id,
          actorUsername: actor.username,
          action: 'settings.updated',
          targetKind: 'site_setting',
          targetId: 'allow_student_registration',
          summary: allowStudentRegistration
            ? 'Mở cho phép học sinh tự đăng ký tài khoản'
            : 'Tạm đóng đăng ký tài khoản học sinh mới',
        })
        .run();

      return { allow_student_registration: allowStudentRegistration };
    },
    { behavior: 'immediate' },
  );
}

export function listAuditLogs(page: number, size: number) {
  return db
    .select({
      id: systemAuditLogs.id,
      actor_id: systemAuditLogs.actorId,
      actor_username: systemAuditLogs.actorUsername,
      action: systemAuditLogs.action,
      target_kind: systemAuditLogs.targetKind,
      target_id: systemAuditLogs.targetId,
      summary: systemAuditLogs.summary,
      created_at: systemAuditLogs.createdAt,
    })
    .from(systemAuditLogs)
    .orderBy(desc(systemAuditLogs.createdAt), desc(systemAuditLogs.id))
    .limit(size + 1)
    .offset((page - 1) * size)
    .all();
}
