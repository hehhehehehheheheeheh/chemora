import { and, eq, gt, lte } from 'drizzle-orm';
import { db } from '../../db/index.js';
import { type StaffRole, teacherSessions, teachers } from '../../db/schema.js';

export interface TeacherAuthRecord {
  id: string;
  username: string | null;
  email: string;
  passwordHash: string;
  fullName: string;
  role: StaffRole;
  mustChangePassword: boolean;
  isActive: boolean;
}

export interface ActiveSessionRecord {
  sessionId: string;
  teacherId: string;
  username: string | null;
  email: string;
  fullName: string;
  role: StaffRole;
  mustChangePassword: boolean;
  expiresAt: Date;
}

export async function findTeacherByIdentifier(
  identifier: string,
): Promise<TeacherAuthRecord | null> {
  const column = identifier.includes('@') ? teachers.email : teachers.username;
  const rows = await db
    .select({
      id: teachers.id,
      username: teachers.username,
      email: teachers.email,
      passwordHash: teachers.passwordHash,
      fullName: teachers.fullName,
      role: teachers.role,
      mustChangePassword: teachers.mustChangePassword,
      isActive: teachers.isActive,
    })
    .from(teachers)
    .where(eq(column, identifier))
    .limit(1);

  return rows[0] ?? null;
}

export async function createTeacherSession(input: {
  id: string;
  teacherId: string;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: Date;
}, verifiedHash: string): Promise<boolean> {
  // Another request may have changed credentials during asynchronous password verification.
  return db.transaction((tx) => {
    const current = tx.select({ hash: teachers.passwordHash }).from(teachers)
      .where(and(eq(teachers.id, input.teacherId), eq(teachers.isActive, true))).get();
    if (current?.hash !== verifiedHash) return false;
    tx.insert(teacherSessions).values(input).run();
    return true;
  }, { behavior: 'immediate' });
}

export async function findActiveSessionWithTeacher(
  tokenHash: string,
): Promise<ActiveSessionRecord | null> {
  const rows = await db
    .select({
      sessionId: teacherSessions.id,
      teacherId: teachers.id,
      username: teachers.username,
      email: teachers.email,
      fullName: teachers.fullName,
      role: teachers.role,
      mustChangePassword: teachers.mustChangePassword,
      expiresAt: teacherSessions.expiresAt,
    })
    .from(teacherSessions)
    .innerJoin(teachers, eq(teacherSessions.teacherId, teachers.id))
    .where(
      and(
        eq(teacherSessions.id, tokenHash),
        gt(teacherSessions.expiresAt, new Date()),
        eq(teachers.isActive, true),
      ),
    )
    .limit(1);

  return rows[0] ?? null;
}

export async function deleteTeacherSession(tokenHash: string): Promise<void> {
  await db.delete(teacherSessions).where(eq(teacherSessions.id, tokenHash));
}

export async function deleteExpiredTeacherSessions(): Promise<void> {
  await db.delete(teacherSessions).where(lte(teacherSessions.expiresAt, new Date()));
}

export function getPasswordHash(id: string) {
  return db.select({ hash: teachers.passwordHash }).from(teachers)
    .where(and(eq(teachers.id, id), eq(teachers.isActive, true))).get()?.hash;
}

export function replacePasswordAndRevokeSessions(id: string, oldHash: string, passwordHash: string) {
  return db.transaction((tx) => {
    const updated = tx.update(teachers).set({ passwordHash, mustChangePassword: false })
      .where(and(eq(teachers.id, id), eq(teachers.passwordHash, oldHash), eq(teachers.isActive, true)))
      .run();
    if (!updated.changes) return false;
    tx.delete(teacherSessions).where(eq(teacherSessions.teacherId, id)).run();
    return true;
  });
}
