import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  chapters,
  grades,
  lessons,
  materialFiles,
  materials,
  teachers,
  type MaterialKind,
  type RoadmapStep,
} from '../../db/schema.js';

export async function ensureGradesSeeded(): Promise<void> {
  const base = [
    { id: 10, name: 'Hóa học 10', slug: 'hoa-10', colorToken: 'grade-10' },
    { id: 11, name: 'Hóa học 11', slug: 'hoa-11', colorToken: 'grade-11' },
    { id: 12, name: 'Hóa học 12', slug: 'hoa-12', colorToken: 'grade-12' },
  ] as const;

  for (const g of base) {
    await db.insert(grades).values(g).onConflictDoNothing();
  }
}

export async function listAdminMaterials(
  instructorId: string,
  filters: { gradeId?: number; kind?: MaterialKind },
) {
  const conditions = [eq(materials.instructorId, instructorId)];
  if (filters.gradeId !== undefined) conditions.push(eq(materials.gradeId, filters.gradeId));
  if (filters.kind !== undefined) conditions.push(eq(materials.kind, filters.kind));

  return db
    .select({
      id: materials.id,
      kind: materials.kind,
      gradeId: materials.gradeId,
      title: materials.title,
      summary: materials.summary,
      hasBody: sql<number>`CASE WHEN ${materials.bodyMd} IS NOT NULL AND length(trim(${materials.bodyMd})) > 0 THEN 1 ELSE 0 END`,
      roadmapStepsJson: materials.roadmapStepsJson,
      pdfFilename: materials.pdfFilename,
      pdfSizeBytes: materials.pdfSizeBytes,
      isPublished: materials.isPublished,
      createdAt: materials.createdAt,
      updatedAt: materials.updatedAt,
    })
    .from(materials)
    .where(and(...conditions))
    .orderBy(desc(materials.updatedAt));
}

export async function findAdminMaterialById(instructorId: string, materialId: string) {
  const rows = await db
    .select({
      id: materials.id,
      instructorId: materials.instructorId,
      kind: materials.kind,
      gradeId: materials.gradeId,
      title: materials.title,
      summary: materials.summary,
      bodyMd: materials.bodyMd,
      roadmapStepsJson: materials.roadmapStepsJson,
      pdfFilename: materials.pdfFilename,
      pdfSizeBytes: materials.pdfSizeBytes,
      isPublished: materials.isPublished,
      createdAt: materials.createdAt,
      updatedAt: materials.updatedAt,
    })
    .from(materials)
    .where(and(eq(materials.id, materialId), eq(materials.instructorId, instructorId)))
    .limit(1);

  return rows[0] ?? null;
}

export async function findOwnedLessonsByIds(instructorId: string, lessonIds: string[]) {
  if (lessonIds.length === 0) return [];
  return db
    .select({ id: lessons.id })
    .from(lessons)
    .where(and(eq(lessons.instructorId, instructorId), inArray(lessons.id, lessonIds)));
}

export async function createMaterialRecord(input: {
  instructorId: string;
  kind: MaterialKind;
  gradeId: number;
  title: string;
  summary: string | null;
  bodyMd: string | null;
  roadmapSteps: RoadmapStep[] | null;
  isPublished: boolean;
  pdf?: { filename: string; content: Buffer; sizeBytes: number } | null;
}) {
  const now = new Date();
  return db.transaction((tx) => {
    const inserted = tx
      .insert(materials)
      .values({
        instructorId: input.instructorId,
        kind: input.kind,
        gradeId: input.gradeId,
        title: input.title,
        summary: input.summary,
        bodyMd: input.bodyMd,
        roadmapStepsJson: input.roadmapSteps,
        pdfFilename: input.pdf?.filename ?? null,
        pdfSizeBytes: input.pdf?.sizeBytes ?? null,
        isPublished: input.isPublished,
        createdAt: now,
        updatedAt: now,
      })
      .returning()
      .get();

    if (input.pdf) {
      tx.insert(materialFiles)
        .values({
          materialId: inserted.id,
          mimeType: 'application/pdf',
          content: input.pdf.content,
          updatedAt: now,
        })
        .run();
    }

    return inserted;
  });
}

export async function updateMaterialRecord(
  instructorId: string,
  materialId: string,
  patch: {
    kind?: MaterialKind;
    gradeId?: number;
    title?: string;
    summary?: string | null;
    bodyMd?: string | null;
    roadmapStepsJson?: RoadmapStep[] | null;
    isPublished?: boolean;
    pdfAction:
      | { mode: 'keep' }
      | { mode: 'remove' }
      | { mode: 'replace'; filename: string; content: Buffer; sizeBytes: number };
  },
) {
  const now = new Date();
  return db.transaction((tx) => {
    const updateValues: Partial<typeof materials.$inferInsert> = {
      updatedAt: now,
    };

    if (patch.kind !== undefined) updateValues.kind = patch.kind;
    if (patch.gradeId !== undefined) updateValues.gradeId = patch.gradeId;
    if (patch.title !== undefined) updateValues.title = patch.title;
    if (patch.summary !== undefined) updateValues.summary = patch.summary;
    if (patch.bodyMd !== undefined) updateValues.bodyMd = patch.bodyMd;
    if (patch.roadmapStepsJson !== undefined) updateValues.roadmapStepsJson = patch.roadmapStepsJson;
    if (patch.isPublished !== undefined) updateValues.isPublished = patch.isPublished;

    if (patch.pdfAction.mode === 'remove') {
      updateValues.pdfFilename = null;
      updateValues.pdfSizeBytes = null;
    } else if (patch.pdfAction.mode === 'replace') {
      updateValues.pdfFilename = patch.pdfAction.filename;
      updateValues.pdfSizeBytes = patch.pdfAction.sizeBytes;
    }

    const updated = tx
      .update(materials)
      .set(updateValues)
      .where(and(eq(materials.id, materialId), eq(materials.instructorId, instructorId)))
      .returning()
      .get();

    if (!updated) {
      return null;
    }

    if (patch.pdfAction.mode === 'remove') {
      tx.delete(materialFiles).where(eq(materialFiles.materialId, materialId)).run();
    } else if (patch.pdfAction.mode === 'replace') {
      tx.insert(materialFiles)
        .values({
          materialId,
          mimeType: 'application/pdf',
          content: patch.pdfAction.content,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: materialFiles.materialId,
          set: {
            mimeType: 'application/pdf',
            content: patch.pdfAction.content,
            updatedAt: now,
          },
        })
        .run();
    }

    return updated;
  });
}

export async function setMaterialPublishedRecord(
  instructorId: string,
  materialId: string,
  isPublished: boolean,
) {
  const rows = await db
    .update(materials)
    .set({ isPublished, updatedAt: new Date() })
    .where(and(eq(materials.id, materialId), eq(materials.instructorId, instructorId)))
    .returning({
      id: materials.id,
      isPublished: materials.isPublished,
      updatedAt: materials.updatedAt,
    });

  return rows[0] ?? null;
}

export async function deleteMaterialRecord(instructorId: string, materialId: string) {
  const rows = await db
    .delete(materials)
    .where(and(eq(materials.id, materialId), eq(materials.instructorId, instructorId)))
    .returning({ id: materials.id });

  return rows[0] ?? null;
}

export async function findAdminMaterialFile(instructorId: string, materialId: string) {
  const rows = await db
    .select({
      filename: materials.pdfFilename,
      sizeBytes: materials.pdfSizeBytes,
      mimeType: materialFiles.mimeType,
      content: materialFiles.content,
    })
    .from(materials)
    .innerJoin(materialFiles, eq(materialFiles.materialId, materials.id))
    .where(and(eq(materials.id, materialId), eq(materials.instructorId, instructorId)))
    .limit(1);

  return rows[0] ?? null;
}

export async function listPublishedMaterials(filters: { gradeId?: number; kind?: MaterialKind }) {
  const conditions = [eq(materials.isPublished, true)];
  if (filters.gradeId !== undefined) conditions.push(eq(materials.gradeId, filters.gradeId));
  if (filters.kind !== undefined) conditions.push(eq(materials.kind, filters.kind));

  return db
    .select({
      id: materials.id,
      kind: materials.kind,
      gradeId: materials.gradeId,
      title: materials.title,
      summary: materials.summary,
      hasBody: sql<number>`CASE WHEN ${materials.bodyMd} IS NOT NULL AND length(trim(${materials.bodyMd})) > 0 THEN 1 ELSE 0 END`,
      roadmapStepsJson: materials.roadmapStepsJson,
      pdfFilename: materials.pdfFilename,
      pdfSizeBytes: materials.pdfSizeBytes,
      updatedAt: materials.updatedAt,
      instructorName: teachers.fullName,
    })
    .from(materials)
    .innerJoin(teachers, eq(materials.instructorId, teachers.id))
    .where(and(...conditions))
    .orderBy(desc(materials.updatedAt));
}

export async function findPublishedMaterialById(materialId: string) {
  const rows = await db
    .select({
      id: materials.id,
      kind: materials.kind,
      gradeId: materials.gradeId,
      title: materials.title,
      summary: materials.summary,
      bodyMd: materials.bodyMd,
      roadmapStepsJson: materials.roadmapStepsJson,
      pdfFilename: materials.pdfFilename,
      pdfSizeBytes: materials.pdfSizeBytes,
      updatedAt: materials.updatedAt,
      instructorName: teachers.fullName,
    })
    .from(materials)
    .innerJoin(teachers, eq(materials.instructorId, teachers.id))
    .where(and(eq(materials.id, materialId), eq(materials.isPublished, true)))
    .limit(1);

  return rows[0] ?? null;
}

export async function findPublishedLessonsForRoadmap(lessonIds: string[]) {
  if (lessonIds.length === 0) return [];
  return db
    .select({
      id: lessons.id,
      slug: lessons.slug,
      title: lessons.title,
    })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(
      and(
        inArray(lessons.id, lessonIds),
        eq(lessons.isPublished, true),
        eq(chapters.isPublished, true),
      ),
    );
}

export async function findPublishedMaterialFile(materialId: string) {
  const rows = await db
    .select({
      filename: materials.pdfFilename,
      sizeBytes: materials.pdfSizeBytes,
      mimeType: materialFiles.mimeType,
      content: materialFiles.content,
    })
    .from(materials)
    .innerJoin(materialFiles, eq(materialFiles.materialId, materials.id))
    .where(and(eq(materials.id, materialId), eq(materials.isPublished, true)))
    .limit(1);

  return rows[0] ?? null;
}
