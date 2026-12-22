import { and, eq, gt, lte, or } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { grades, siteSettings, studentSessions, students, teachers } from '../../db/schema.js';

export interface StudentAuthRecord {
  id: string;
  username: string | null;
  email: string;
  passwordHash: string;
  fullName: string;
  gradeId: number | null;
  learningGoal: string | null;
  isActive: boolean;
}

export interface ActiveStudentSessionRecord {
  sessionId: string;
  studentId: string;
  username: string | null;
  email: string;
  fullName: string;
  gradeId: number | null;
  learningGoal: string | null;
  expiresAt: Date;
}

export async function ensureBaseGradesExist(): Promise<void> {
  const base = [
    { id: 10, name: 'Hóa học 10', slug: 'hoa-10', colorToken: 'grade-10' },
    { id: 11, name: 'Hóa học 11', slug: 'hoa-11', colorToken: 'grade-11' },
    { id: 12, name: 'Hóa học 12', slug: 'hoa-12', colorToken: 'grade-12' },
  ] as const;

  for (const g of base) {
    await db.insert(grades).values(g).onConflictDoNothing();
  }
}

export async function findStudentByIdentifier(
  identifier: string,
): Promise<StudentAuthRecord | null> {
  const column = identifier.includes('@') ? students.email : students.username;
  const rows = await db
    .select({
      id: students.id,
      username: students.username,
      email: students.email,
      passwordHash: students.passwordHash,
      fullName: students.fullName,
      gradeId: students.gradeId,
      learningGoal: students.learningGoal,
      isActive: students.isActive,
    })
    .from(students)
    .where(eq(column, identifier))
    .limit(1);

  return rows[0] ?? null;
}

export type CreateStudentResult =
  | { status: 'created'; student: StudentAuthRecord }
  | { status: 'registration_closed' }
  | { status: 'conflict' };

export function createStudentAtomic(input: {
  username: string;
  email: string;
  passwordHash: string;
  fullName: string;
  gradeId: number | null;
  learningGoal: string | null;
}): CreateStudentResult {
  return db.transaction(
    (tx): CreateStudentResult => {
      const regSetting = tx
        .select({ valueJson: siteSettings.valueJson })
        .from(siteSettings)
        .where(eq(siteSettings.key, 'allow_student_registration'))
        .get();
      if (regSetting && regSetting.valueJson?.enabled === false) {
        return { status: 'registration_closed' };
      }

      const teacherConflict = tx
        .select({ id: teachers.id })
        .from(teachers)
        .where(or(eq(teachers.email, input.email), eq(teachers.username, input.username)))
        .get();

      if (teacherConflict) {
        return { status: 'conflict' };
      }

      const inserted = tx
        .insert(students)
        .values({
          username: input.username,
          email: input.email,
          passwordHash: input.passwordHash,
          fullName: input.fullName,
          gradeId: input.gradeId,
          learningGoal: input.learningGoal,
          isActive: true,
        })
        .onConflictDoNothing()
        .returning({
          id: students.id,
          username: students.username,
          email: students.email,
          passwordHash: students.passwordHash,
          fullName: students.fullName,
          gradeId: students.gradeId,
          learningGoal: students.learningGoal,
          isActive: students.isActive,
        })
        .get();

      if (!inserted) {
        return { status: 'conflict' };
      }
      return { status: 'created', student: inserted };
    },
    { behavior: 'immediate' },
  );
}

export async function updateStudentProfileRecord(
  studentId: string,
  patch: { fullName?: string; gradeId?: number; learningGoal?: string | null },
): Promise<{
  id: string;
  username: string | null;
  email: string;
  fullName: string;
  gradeId: number | null;
  learningGoal: string | null;
} | null> {
  const rows = await db
    .update(students)
    .set(patch)
    .where(eq(students.id, studentId))
    .returning({
      id: students.id,
      username: students.username,
      email: students.email,
      fullName: students.fullName,
      gradeId: students.gradeId,
      learningGoal: students.learningGoal,
    });

  return rows[0] ?? null;
}

export async function createStudentSession(input: {
  id: string;
  studentId: string;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: Date;
}): Promise<void> {
  await db.insert(studentSessions).values({
    id: input.id,
    studentId: input.studentId,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    expiresAt: input.expiresAt,
  });
}

export async function findActiveStudentSession(
  tokenHash: string,
): Promise<ActiveStudentSessionRecord | null> {
  const rows = await db
    .select({
      sessionId: studentSessions.id,
      studentId: students.id,
      username: students.username,
      email: students.email,
      fullName: students.fullName,
      gradeId: students.gradeId,
      learningGoal: students.learningGoal,
      expiresAt: studentSessions.expiresAt,
    })
    .from(studentSessions)
    .innerJoin(students, eq(studentSessions.studentId, students.id))
    .where(
      and(
        eq(studentSessions.id, tokenHash),
        gt(studentSessions.expiresAt, new Date()),
        eq(students.isActive, true),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function deleteStudentSession(tokenHash: string): Promise<void> {
  await db.delete(studentSessions).where(eq(studentSessions.id, tokenHash));
}

export async function deleteExpiredStudentSessions(): Promise<void> {
  await db.delete(studentSessions).where(lte(studentSessions.expiresAt, new Date()));
}
