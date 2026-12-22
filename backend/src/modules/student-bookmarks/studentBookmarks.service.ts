import type { BookmarkKind, MaterialKind } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import {
  deleteStudentBookmarkRecord,
  existsPublishedLesson,
  existsPublishedMaterial,
  listStudentFormulaBookmarks,
  listStudentLessonBookmarks,
  listStudentMaterialBookmarks,
  upsertStudentBookmarkRecord,
} from './studentBookmarks.repository.js';

export interface FormulaBookmarkDto {
  kind: 'formula';
  resource_id: string;
  created_at: string;
}

export interface LessonBookmarkDto {
  kind: 'lesson';
  resource_id: string;
  created_at: string;
  meta: {
    title: string;
    slug: string;
    grade_id: number;
    chapter_title: string;
    estimated_minutes: number;
  };
}

export interface MaterialBookmarkDto {
  kind: 'material';
  resource_id: string;
  created_at: string;
  meta: {
    title: string;
    material_kind: MaterialKind;
    grade_id: number;
    summary: string | null;
    has_pdf: boolean;
  };
}

export type StudentBookmarkDto = FormulaBookmarkDto | LessonBookmarkDto | MaterialBookmarkDto;

interface SortableBookmarkEntry {
  createdAtMs: number;
  dto: StudentBookmarkDto;
}

export async function listStudentBookmarks(
  studentId: string,
  kind?: BookmarkKind,
): Promise<{ items: StudentBookmarkDto[] }> {
  const entries: SortableBookmarkEntry[] = [];

  if (!kind || kind === 'formula') {
    const formulaRows = await listStudentFormulaBookmarks(studentId);
    for (const row of formulaRows) {
      entries.push({
        createdAtMs: row.createdAt.getTime(),
        dto: {
          kind: 'formula',
          resource_id: row.resourceId,
          created_at: row.createdAt.toISOString(),
        },
      });
    }
  }

  if (!kind || kind === 'lesson') {
    const lessonRows = await listStudentLessonBookmarks(studentId);
    for (const row of lessonRows) {
      entries.push({
        createdAtMs: row.createdAt.getTime(),
        dto: {
          kind: 'lesson',
          resource_id: row.resourceId,
          created_at: row.createdAt.toISOString(),
          meta: {
            title: row.title,
            slug: row.slug,
            grade_id: row.gradeId,
            chapter_title: row.chapterTitle,
            estimated_minutes: row.estimatedMinutes,
          },
        },
      });
    }
  }

  if (!kind || kind === 'material') {
    const materialRows = await listStudentMaterialBookmarks(studentId);
    for (const row of materialRows) {
      entries.push({
        createdAtMs: row.createdAt.getTime(),
        dto: {
          kind: 'material',
          resource_id: row.resourceId,
          created_at: row.createdAt.toISOString(),
          meta: {
            title: row.title,
            material_kind: row.materialKind,
            grade_id: row.gradeId,
            summary: row.summary,
            has_pdf: Boolean(row.pdfFilename),
          },
        },
      });
    }
  }

  entries.sort((a, b) => b.createdAtMs - a.createdAtMs);

  return {
    items: entries.map((entry) => entry.dto),
  };
}

export async function saveStudentBookmark(
  studentId: string,
  kind: BookmarkKind,
  resourceId: string,
): Promise<{
  kind: BookmarkKind;
  resource_id: string;
  saved: true;
  created_at: string;
}> {
  if (kind === 'lesson') {
    const published = await existsPublishedLesson(resourceId);
    if (!published) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'Không tìm thấy bài học hoặc bài học chưa được xuất bản.',
      );
    }
  } else if (kind === 'material') {
    const published = await existsPublishedMaterial(resourceId);
    if (!published) {
      throw new AppError(
        404,
        'NOT_FOUND',
        'Không tìm thấy tài liệu hoặc tài liệu chưa được xuất bản.',
      );
    }
  }

  const record = await upsertStudentBookmarkRecord({
    studentId,
    kind,
    resourceId,
  });

  return {
    kind,
    resource_id: resourceId,
    saved: true,
    created_at: record.createdAt.toISOString(),
  };
}

export async function removeStudentBookmark(
  studentId: string,
  kind: BookmarkKind,
  resourceId: string,
): Promise<{
  kind: BookmarkKind;
  resource_id: string;
  saved: false;
}> {
  await deleteStudentBookmarkRecord({
    studentId,
    kind,
    resourceId,
  });

  return {
    kind,
    resource_id: resourceId,
    saved: false,
  };
}
