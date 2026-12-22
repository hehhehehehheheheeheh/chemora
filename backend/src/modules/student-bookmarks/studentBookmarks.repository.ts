import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  chapters,
  lessons,
  materials,
  studentBookmarks,
  type BookmarkKind,
  type MaterialKind,
} from '../../db/schema.js';

export interface FormulaBookmarkRow {
  resourceId: string;
  createdAt: Date;
}

export interface LessonBookmarkRow {
  resourceId: string;
  createdAt: Date;
  title: string;
  slug: string;
  gradeId: number;
  chapterTitle: string;
  estimatedMinutes: number;
}

export interface MaterialBookmarkRow {
  resourceId: string;
  createdAt: Date;
  title: string;
  materialKind: MaterialKind;
  gradeId: number;
  summary: string | null;
  pdfFilename: string | null;
}

export async function listStudentFormulaBookmarks(
  studentId: string,
): Promise<FormulaBookmarkRow[]> {
  return db
    .select({
      resourceId: studentBookmarks.resourceId,
      createdAt: studentBookmarks.createdAt,
    })
    .from(studentBookmarks)
    .where(
      and(eq(studentBookmarks.studentId, studentId), eq(studentBookmarks.kind, 'formula')),
    )
    .orderBy(desc(studentBookmarks.createdAt));
}

export async function listStudentLessonBookmarks(
  studentId: string,
): Promise<LessonBookmarkRow[]> {
  return db
    .select({
      resourceId: studentBookmarks.resourceId,
      createdAt: studentBookmarks.createdAt,
      title: lessons.title,
      slug: lessons.slug,
      gradeId: chapters.gradeId,
      chapterTitle: chapters.title,
      estimatedMinutes: lessons.estimatedMinutes,
    })
    .from(studentBookmarks)
    .innerJoin(lessons, eq(studentBookmarks.resourceId, lessons.id))
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(
        eq(studentBookmarks.studentId, studentId),
        eq(studentBookmarks.kind, 'lesson'),
        eq(lessons.isPublished, true),
        eq(chapters.isPublished, true),
      ),
    )
    .orderBy(desc(studentBookmarks.createdAt));
}

export async function listStudentMaterialBookmarks(
  studentId: string,
): Promise<MaterialBookmarkRow[]> {
  return db
    .select({
      resourceId: studentBookmarks.resourceId,
      createdAt: studentBookmarks.createdAt,
      title: materials.title,
      materialKind: materials.kind,
      gradeId: materials.gradeId,
      summary: materials.summary,
      pdfFilename: materials.pdfFilename,
    })
    .from(studentBookmarks)
    .innerJoin(materials, eq(studentBookmarks.resourceId, materials.id))
    .where(
      and(
        eq(studentBookmarks.studentId, studentId),
        eq(studentBookmarks.kind, 'material'),
        eq(materials.isPublished, true),
      ),
    )
    .orderBy(desc(studentBookmarks.createdAt));
}

export async function existsPublishedLesson(lessonId: string): Promise<boolean> {
  const rows = await db
    .select({ id: lessons.id })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(
        eq(lessons.id, lessonId),
        eq(lessons.isPublished, true),
        eq(chapters.isPublished, true),
      ),
    )
    .limit(1);

  return rows.length > 0;
}

export async function existsPublishedMaterial(materialId: string): Promise<boolean> {
  const rows = await db
    .select({ id: materials.id })
    .from(materials)
    .where(and(eq(materials.id, materialId), eq(materials.isPublished, true)))
    .limit(1);

  return rows.length > 0;
}

export async function upsertStudentBookmarkRecord(input: {
  studentId: string;
  kind: BookmarkKind;
  resourceId: string;
}): Promise<{ createdAt: Date }> {
  const now = new Date();

  await db
    .insert(studentBookmarks)
    .values({
      studentId: input.studentId,
      kind: input.kind,
      resourceId: input.resourceId,
      createdAt: now,
    })
    .onConflictDoNothing({
      target: [studentBookmarks.studentId, studentBookmarks.kind, studentBookmarks.resourceId],
    });

  const rows = await db
    .select({ createdAt: studentBookmarks.createdAt })
    .from(studentBookmarks)
    .where(
      and(
        eq(studentBookmarks.studentId, input.studentId),
        eq(studentBookmarks.kind, input.kind),
        eq(studentBookmarks.resourceId, input.resourceId),
      ),
    )
    .limit(1);

  return { createdAt: rows[0]?.createdAt ?? now };
}

export async function deleteStudentBookmarkRecord(input: {
  studentId: string;
  kind: BookmarkKind;
  resourceId: string;
}): Promise<void> {
  await db
    .delete(studentBookmarks)
    .where(
      and(
        eq(studentBookmarks.studentId, input.studentId),
        eq(studentBookmarks.kind, input.kind),
        eq(studentBookmarks.resourceId, input.resourceId),
      ),
    );
}
