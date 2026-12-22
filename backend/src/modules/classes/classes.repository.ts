import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  assignmentSubmissions,
  classAssignments,
  classes,
  classMembers,
  examAttempts,
  examQuestions,
  exams,
  students,
  teachers,
  type AttemptStatus,
  type ExamCategory,
} from '../../db/schema.js';
import type { ArchivedFilter } from './classes.schema.js';

export type ClassRow = typeof classes.$inferSelect;
export type ClassAssignmentRow = typeof classAssignments.$inferSelect;
export type AssignmentSubmissionRow = typeof assignmentSubmissions.$inferSelect;

export interface ClassMemberWithStudentRow {
  studentId: string;
  fullName: string;
  username: string | null;
  gradeId: number | null;
  joinedAt: Date;
}

export interface ClassAssignmentWithExamRow {
  id: string;
  classId: string;
  instructorId: string;
  examId: string;
  title: string;
  instructions: string | null;
  dueAt: Date | null;
  createdAt: Date;
  examTitle: string;
  examGradeId: number;
  examCategory: ExamCategory;
  examDurationMinutes: number;
  examTotalPoints: number;
  examIsPublished: boolean;
}

export interface AttributedAttemptRow {
  id: string;
  examId: string;
  studentId: string | null;
  status: AttemptStatus;
  score: number | null;
  maxScore: number;
  correctCount: number;
  draftAnswersJson: Record<string, unknown> | null;
  isOvertime: boolean;
  startedAt: Date;
  expiresAt: Date;
  submittedAt: Date | null;
}

export interface StudentJoinedClassRow {
  id: string;
  gradeId: number;
  name: string;
  description: string | null;
  instructorName: string;
  isArchived: boolean;
  joinedAt: Date;
}

export function listClassesByInstructor(instructorId: string, archived: ArchivedFilter): ClassRow[] {
  const conditions = [eq(classes.instructorId, instructorId)];
  if (archived === 'active') {
    conditions.push(eq(classes.isArchived, false));
  } else if (archived === 'archived') {
    conditions.push(eq(classes.isArchived, true));
  }

  return db
    .select()
    .from(classes)
    .where(and(...conditions))
    .orderBy(desc(classes.createdAt), desc(classes.id))
    .all();
}

export function countMembersByClassIds(classIds: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  if (classIds.length === 0) return counts;

  const rows = db
    .select({ classId: classMembers.classId })
    .from(classMembers)
    .where(inArray(classMembers.classId, classIds))
    .all();

  for (const row of rows) {
    counts.set(row.classId, (counts.get(row.classId) ?? 0) + 1);
  }
  return counts;
}

export function countAssignmentsByClassIds(classIds: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  if (classIds.length === 0) return counts;

  const rows = db
    .select({ classId: classAssignments.classId })
    .from(classAssignments)
    .where(inArray(classAssignments.classId, classIds))
    .all();

  for (const row of rows) {
    counts.set(row.classId, (counts.get(row.classId) ?? 0) + 1);
  }
  return counts;
}

export function insertClassIfCodeFree(input: {
  instructorId: string;
  gradeId: number;
  name: string;
  description: string | null;
  joinCode: string;
  now: Date;
}): ClassRow | null {
  const inserted = db
    .insert(classes)
    .values({
      instructorId: input.instructorId,
      gradeId: input.gradeId,
      name: input.name,
      description: input.description,
      joinCode: input.joinCode,
      isArchived: false,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .onConflictDoNothing({ target: classes.joinCode })
    .returning()
    .get();

  return inserted ?? null;
}

export function findClassByIdAndInstructor(classId: string, instructorId: string): ClassRow | null {
  return (
    db
      .select()
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.instructorId, instructorId)))
      .get() ?? null
  );
}

export function findClassByJoinCode(joinCode: string): ClassRow | null {
  return db.select().from(classes).where(eq(classes.joinCode, joinCode)).get() ?? null;
}

export function updateClassByIdAndInstructor(
  classId: string,
  instructorId: string,
  patch: {
    name?: string;
    gradeId?: number;
    description?: string | null;
    isArchived?: boolean;
    updatedAt: Date;
  },
): ClassRow | null {
  const updated = db
    .update(classes)
    .set(patch)
    .where(and(eq(classes.id, classId), eq(classes.instructorId, instructorId)))
    .returning()
    .get();

  return updated ?? null;
}

export function listClassMembersWithStudents(classId: string): ClassMemberWithStudentRow[] {
  return db
    .select({
      studentId: classMembers.studentId,
      fullName: students.fullName,
      username: students.username,
      gradeId: students.gradeId,
      joinedAt: classMembers.joinedAt,
    })
    .from(classMembers)
    .innerJoin(students, eq(classMembers.studentId, students.id))
    .where(eq(classMembers.classId, classId))
    .orderBy(asc(classMembers.joinedAt), asc(students.fullName))
    .all();
}

export function isStudentMemberOfClass(classId: string, studentId: string): boolean {
  const row = db
    .select({ studentId: classMembers.studentId })
    .from(classMembers)
    .where(and(eq(classMembers.classId, classId), eq(classMembers.studentId, studentId)))
    .get();

  return Boolean(row);
}

export function deleteClassMember(classId: string, studentId: string): boolean {
  const deleted = db
    .delete(classMembers)
    .where(and(eq(classMembers.classId, classId), eq(classMembers.studentId, studentId)))
    .returning({ studentId: classMembers.studentId })
    .all();

  return deleted.length > 0;
}

export function countClassMembers(classId: string): number {
  const row = db
    .select({ value: count() })
    .from(classMembers)
    .where(eq(classMembers.classId, classId))
    .get();
  return row?.value ?? 0;
}

export function findExamForAssignment(examId: string) {
  return (
    db
      .select({
        id: exams.id,
        title: exams.title,
        gradeId: exams.gradeId,
        instructorId: exams.instructorId,
        category: exams.category,
        durationMinutes: exams.durationMinutes,
        totalPoints: exams.totalPoints,
        isPublished: exams.isPublished,
      })
      .from(exams)
      .where(eq(exams.id, examId))
      .get() ?? null
  );
}

export function computeExamMaxScoresByExamIds(examIds: string[]): Map<string, number> {
  const sumMap = new Map<string, number>();
  if (examIds.length === 0) return sumMap;

  const rows = db
    .select({
      examId: examQuestions.examId,
      points: examQuestions.points,
    })
    .from(examQuestions)
    .where(inArray(examQuestions.examId, examIds))
    .all();

  for (const row of rows) {
    sumMap.set(row.examId, Number(((sumMap.get(row.examId) ?? 0) + row.points).toFixed(2)));
  }
  return sumMap;
}

export function countQuestionsForExam(examId: string): { count: number; totalPoints: number } {
  const rows = db
    .select({ points: examQuestions.points })
    .from(examQuestions)
    .where(eq(examQuestions.examId, examId))
    .all();

  const totalPoints = Number(rows.reduce((sum, r) => sum + r.points, 0).toFixed(2));
  return { count: rows.length, totalPoints };
}

export function insertClassAssignment(input: {
  classId: string;
  instructorId: string;
  examId: string;
  title: string;
  instructions: string | null;
  dueAt: Date | null;
  createdAt: Date;
}): ClassAssignmentRow {
  const inserted = db
    .insert(classAssignments)
    .values({
      classId: input.classId,
      instructorId: input.instructorId,
      examId: input.examId,
      title: input.title,
      instructions: input.instructions,
      dueAt: input.dueAt,
      createdAt: input.createdAt,
    })
    .returning()
    .get();

  if (!inserted) {
    throw new Error('Failed to create class assignment');
  }
  return inserted;
}

export function listClassAssignmentsWithExam(classId: string): ClassAssignmentWithExamRow[] {
  return db
    .select({
      id: classAssignments.id,
      classId: classAssignments.classId,
      instructorId: classAssignments.instructorId,
      examId: classAssignments.examId,
      title: classAssignments.title,
      instructions: classAssignments.instructions,
      dueAt: classAssignments.dueAt,
      createdAt: classAssignments.createdAt,
      examTitle: exams.title,
      examGradeId: exams.gradeId,
      examCategory: exams.category,
      examDurationMinutes: exams.durationMinutes,
      examTotalPoints: exams.totalPoints,
      examIsPublished: exams.isPublished,
    })
    .from(classAssignments)
    .innerJoin(exams, eq(classAssignments.examId, exams.id))
    .where(eq(classAssignments.classId, classId))
    .orderBy(desc(classAssignments.createdAt), desc(classAssignments.id))
    .all();
}

export function listAssignmentsWithExamByClassIds(classIds: string[]): ClassAssignmentWithExamRow[] {
  if (classIds.length === 0) return [];
  return db
    .select({
      id: classAssignments.id,
      classId: classAssignments.classId,
      instructorId: classAssignments.instructorId,
      examId: classAssignments.examId,
      title: classAssignments.title,
      instructions: classAssignments.instructions,
      dueAt: classAssignments.dueAt,
      createdAt: classAssignments.createdAt,
      examTitle: exams.title,
      examGradeId: exams.gradeId,
      examCategory: exams.category,
      examDurationMinutes: exams.durationMinutes,
      examTotalPoints: exams.totalPoints,
      examIsPublished: exams.isPublished,
    })
    .from(classAssignments)
    .innerJoin(exams, eq(classAssignments.examId, exams.id))
    .where(inArray(classAssignments.classId, classIds))
    .all();
}

export function findClassAssignmentWithExam(
  classId: string,
  assignmentId: string,
): ClassAssignmentWithExamRow | null {
  return (
    db
      .select({
        id: classAssignments.id,
        classId: classAssignments.classId,
        instructorId: classAssignments.instructorId,
        examId: classAssignments.examId,
        title: classAssignments.title,
        instructions: classAssignments.instructions,
        dueAt: classAssignments.dueAt,
        createdAt: classAssignments.createdAt,
        examTitle: exams.title,
        examGradeId: exams.gradeId,
        examCategory: exams.category,
        examDurationMinutes: exams.durationMinutes,
        examTotalPoints: exams.totalPoints,
        examIsPublished: exams.isPublished,
      })
      .from(classAssignments)
      .innerJoin(exams, eq(classAssignments.examId, exams.id))
      .where(and(eq(classAssignments.id, assignmentId), eq(classAssignments.classId, classId)))
      .get() ?? null
  );
}

export function deleteClassAssignmentById(
  classId: string,
  assignmentId: string,
  instructorId: string,
): boolean {
  const deleted = db
    .delete(classAssignments)
    .where(
      and(
        eq(classAssignments.id, assignmentId),
        eq(classAssignments.classId, classId),
        eq(classAssignments.instructorId, instructorId),
      ),
    )
    .returning({ id: classAssignments.id })
    .all();

  return deleted.length > 0;
}

export function listSubmissionsByAssignmentIds(assignmentIds: string[]): AssignmentSubmissionRow[] {
  if (assignmentIds.length === 0) return [];
  return db
    .select()
    .from(assignmentSubmissions)
    .where(inArray(assignmentSubmissions.assignmentId, assignmentIds))
    .all();
}

export function listStudentSubmissionsByAssignmentIds(
  studentId: string,
  assignmentIds: string[],
): AssignmentSubmissionRow[] {
  if (assignmentIds.length === 0) return [];
  return db
    .select()
    .from(assignmentSubmissions)
    .where(
      and(
        eq(assignmentSubmissions.studentId, studentId),
        inArray(assignmentSubmissions.assignmentId, assignmentIds),
      ),
    )
    .all();
}

export function findSubmissionByAssignmentAndStudent(
  assignmentId: string,
  studentId: string,
): AssignmentSubmissionRow | null {
  return (
    db
      .select()
      .from(assignmentSubmissions)
      .where(
        and(
          eq(assignmentSubmissions.assignmentId, assignmentId),
          eq(assignmentSubmissions.studentId, studentId),
        ),
      )
      .get() ?? null
  );
}

export function listAttemptsByIds(attemptIds: string[]): Map<string, AttributedAttemptRow> {
  const map = new Map<string, AttributedAttemptRow>();
  if (attemptIds.length === 0) return map;

  const rows = db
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
    .where(inArray(examAttempts.id, attemptIds))
    .all();

  for (const row of rows) {
    map.set(row.id, row);
  }
  return map;
}

export function findAttemptById(attemptId: string): AttributedAttemptRow | null {
  return (
    db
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
      .where(eq(examAttempts.id, attemptId))
      .get() ?? null
  );
}

export function upsertAssignmentFeedback(input: {
  assignmentId: string;
  studentId: string;
  feedback: string | null;
  now: Date;
}): { studentId: string; teacherFeedback: string | null; feedbackUpdatedAt: Date | null } {
  const feedbackUpdatedAt = input.feedback !== null ? input.now : null;

  db.insert(assignmentSubmissions)
    .values({
      assignmentId: input.assignmentId,
      studentId: input.studentId,
      attemptId: null,
      teacherFeedback: input.feedback,
      feedbackUpdatedAt,
      createdAt: input.now,
      updatedAt: input.now,
    })
    .onConflictDoUpdate({
      target: [assignmentSubmissions.assignmentId, assignmentSubmissions.studentId],
      set: {
        teacherFeedback: input.feedback,
        feedbackUpdatedAt,
        updatedAt: input.now,
      },
    })
    .run();

  return {
    studentId: input.studentId,
    teacherFeedback: input.feedback,
    feedbackUpdatedAt,
  };
}

// ---------- Student Queries ----------

export function listClassesJoinedByStudent(studentId: string): StudentJoinedClassRow[] {
  return db
    .select({
      id: classes.id,
      gradeId: classes.gradeId,
      name: classes.name,
      description: classes.description,
      instructorName: teachers.fullName,
      isArchived: classes.isArchived,
      joinedAt: classMembers.joinedAt,
    })
    .from(classMembers)
    .innerJoin(classes, eq(classMembers.classId, classes.id))
    .innerJoin(teachers, eq(classes.instructorId, teachers.id))
    .where(eq(classMembers.studentId, studentId))
    .orderBy(desc(classMembers.joinedAt), desc(classes.id))
    .all();
}

export function findStudentJoinedClassById(
  classId: string,
  studentId: string,
): StudentJoinedClassRow | null {
  return (
    db
      .select({
        id: classes.id,
        gradeId: classes.gradeId,
        name: classes.name,
        description: classes.description,
        instructorName: teachers.fullName,
        isArchived: classes.isArchived,
        joinedAt: classMembers.joinedAt,
      })
      .from(classMembers)
      .innerJoin(classes, eq(classMembers.classId, classes.id))
      .innerJoin(teachers, eq(classes.instructorId, teachers.id))
      .where(and(eq(classMembers.classId, classId), eq(classMembers.studentId, studentId)))
      .get() ?? null
  );
}

export type JoinClassAtomicResult =
  | { outcome: 'not_found' }
  | { outcome: 'archived' }
  | { outcome: 'joined'; classId: string; name: string; alreadyJoined: boolean };

export function joinClassByCodeAtomic(
  studentId: string,
  joinCode: string,
  now: Date,
): JoinClassAtomicResult {
  return db.transaction(
    (tx) => {
      const cls = tx.select().from(classes).where(eq(classes.joinCode, joinCode)).get();
      if (!cls) {
        return { outcome: 'not_found' as const };
      }
      if (cls.isArchived) {
        return { outcome: 'archived' as const };
      }

      const inserted = tx
        .insert(classMembers)
        .values({
          classId: cls.id,
          studentId,
          joinedAt: now,
        })
        .onConflictDoNothing({ target: [classMembers.classId, classMembers.studentId] })
        .returning({ classId: classMembers.classId })
        .all();

      return {
        outcome: 'joined' as const,
        classId: cls.id,
        name: cls.name,
        alreadyJoined: inserted.length === 0,
      };
    },
    { behavior: 'immediate' },
  );
}

export type StartAssignmentAttemptAtomicResult =
  | { kind: 'already_submitted'; attemptId: string }
  | { kind: 'resumed'; attemptId: string }
  | { kind: 'created'; attemptId: string }
  | { kind: 'needs_finalize'; attempt: AttributedAttemptRow };

export function startOrReuseAssignmentAttemptAtomic(input: {
  assignmentId: string;
  assignmentCreatedAt: Date;
  examId: string;
  examCategory: ExamCategory;
  durationMinutes: number;
  maxScore: number;
  studentId: string;
  studentName: string;
  now: Date;
}): StartAssignmentAttemptAtomicResult {
  return db.transaction(
    (tx) => {
      const sub = tx
        .select()
        .from(assignmentSubmissions)
        .where(
          and(
            eq(assignmentSubmissions.assignmentId, input.assignmentId),
            eq(assignmentSubmissions.studentId, input.studentId),
          ),
        )
        .get();

      if (sub?.attemptId) {
        const linked = tx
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
          .where(eq(examAttempts.id, sub.attemptId))
          .get();

        const isValidAttributed =
          linked &&
          linked.studentId === input.studentId &&
          linked.examId === input.examId &&
          linked.startedAt.getTime() >= input.assignmentCreatedAt.getTime();

        if (isValidAttributed) {
          if (linked.status === 'submitted') {
            return { kind: 'already_submitted' as const, attemptId: linked.id };
          }
          const isExpiredTimed =
            input.examCategory !== 'practice' &&
            input.now.getTime() > linked.expiresAt.getTime();
          if (isExpiredTimed) {
            return { kind: 'needs_finalize' as const, attempt: linked };
          }
          return { kind: 'resumed' as const, attemptId: linked.id };
        }
      }

      // Guarantee post-assignment timestamp even within the same millisecond
      const startedAt = new Date(
        Math.max(input.now.getTime(), input.assignmentCreatedAt.getTime()),
      );
      const expiresAt = new Date(startedAt.getTime() + input.durationMinutes * 60 * 1000);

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
          startedAt,
          expiresAt,
        })
        .returning({ id: examAttempts.id })
        .get();

      if (!created) {
        throw new Error('Failed to create exam attempt for assignment');
      }

      tx.insert(assignmentSubmissions)
        .values({
          assignmentId: input.assignmentId,
          studentId: input.studentId,
          attemptId: created.id,
          teacherFeedback: null,
          feedbackUpdatedAt: null,
          createdAt: input.now,
          updatedAt: input.now,
        })
        .onConflictDoUpdate({
          target: [assignmentSubmissions.assignmentId, assignmentSubmissions.studentId],
          set: {
            attemptId: created.id,
            updatedAt: input.now,
          },
        })
        .run();

      return { kind: 'created' as const, attemptId: created.id };
    },
    { behavior: 'immediate' },
  );
}
