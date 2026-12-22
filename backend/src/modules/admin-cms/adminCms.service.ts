import crypto from 'node:crypto';
import type { LessonKind } from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';
import {
  countLessonProgress,
  countLessonsInChapter,
  createChapterRecord,
  createLessonRecordWithQuizAtomic,
  deleteChapterRecord,
  deleteLessonRecord,
  ensureGradesSeeded,
  findChapterByIdForInstructor,
  findChapterBySlug,
  findLessonByIdAdmin,
  findLessonBySlugAdmin,
  getAdminOverviewCounts,
  listChaptersAdmin,
  listLessonQuizCandidatesAdmin,
  listLessonsAdmin,
  updateChapterRecord,
  updateLessonRecordWithQuizAtomic,
} from './adminCms.repository.js';
import type {
  CreateChapterBody,
  CreateLessonBody,
  UpdateChapterBody,
  UpdateLessonBody,
} from './adminCms.schema.js';

function slugifyVietnamese(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return base || `item-${crypto.randomBytes(3).toString('hex')}`;
}

export async function getAdminOverview(instructorId: string) {
  return getAdminOverviewCounts(instructorId);
}

export async function getChaptersForAdmin(instructorId: string, gradeId?: number) {
  const rows = await listChaptersAdmin(instructorId, gradeId);
  return rows.map((c) => ({
    id: c.id,
    grade_id: c.gradeId,
    order_index: c.orderIndex,
    symbol: c.symbol,
    title: c.title,
    slug: c.slug,
    description: c.description,
    is_published: c.isPublished,
    lesson_count: Number(c.lessonCount ?? 0),
  }));
}

export async function createChapter(instructorId: string, input: CreateChapterBody) {
  await ensureGradesSeeded();
  let slug = input.slug?.trim() || slugifyVietnamese(`hoa-${input.grade_id}-${input.title}`);
  const existing = await findChapterBySlug(slug);
  if (existing) {
    if (input.slug) {
      throw new AppError(409, 'CONFLICT', 'Slug chương đã tồn tại.');
    }
    slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
  }

  const created = await createChapterRecord({
    instructorId,
    gradeId: input.grade_id,
    orderIndex: input.order_index,
    symbol: input.symbol?.trim() || null,
    title: input.title.trim(),
    slug,
    description: input.description?.trim() || null,
    isPublished: input.is_published,
  });

  return {
    id: created.id,
    grade_id: created.gradeId,
    order_index: created.orderIndex,
    symbol: created.symbol,
    title: created.title,
    slug: created.slug,
    description: created.description,
    is_published: created.isPublished,
    lesson_count: 0,
  };
}

export async function updateChapter(instructorId: string, id: string, input: UpdateChapterBody) {
  const existing = await findChapterByIdForInstructor(instructorId, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy chương học.');
  }

  if (input.slug && input.slug !== existing.slug) {
    const conflict = await findChapterBySlug(input.slug);
    if (conflict) {
      throw new AppError(409, 'CONFLICT', 'Slug chương đã tồn tại.');
    }
  }

  const updated = await updateChapterRecord(instructorId, id, {
    ...(input.grade_id !== undefined ? { gradeId: input.grade_id } : {}),
    ...(input.order_index !== undefined ? { orderIndex: input.order_index } : {}),
    ...(input.symbol !== undefined ? { symbol: input.symbol ? input.symbol.trim() : null } : {}),
    ...(input.title !== undefined ? { title: input.title.trim() } : {}),
    ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
    ...(input.description !== undefined
      ? { description: input.description ? input.description.trim() : null }
      : {}),
    ...(input.is_published !== undefined ? { isPublished: input.is_published } : {}),
  });

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy chương học.');
  }

  const lessonCount = await countLessonsInChapter(updated.id);

  return {
    id: updated.id,
    grade_id: updated.gradeId,
    order_index: updated.orderIndex,
    symbol: updated.symbol,
    title: updated.title,
    slug: updated.slug,
    description: updated.description,
    is_published: updated.isPublished,
    lesson_count: lessonCount,
  };
}

export async function deleteChapter(instructorId: string, id: string) {
  const existing = await findChapterByIdForInstructor(instructorId, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy chương học.');
  }

  const lessonCount = await countLessonsInChapter(id);
  if (lessonCount > 0) {
    throw new AppError(
      409,
      'CONFLICT',
      'Chỉ được xóa chương rỗng chưa có bài học. Hãy gỡ xuất bản hoặc di chuyển bài học trước.',
    );
  }

  const deleted = await deleteChapterRecord(instructorId, id);
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy chương học.');
  }
  return { deleted: true, id: deleted.id };
}

export async function getLessonsForAdmin(
  instructorId: string,
  filters: {
    gradeId?: number;
    chapterId?: string;
    status: 'all' | 'published' | 'draft';
    kind?: 'all' | LessonKind;
  },
) {
  const rows = await listLessonsAdmin(instructorId, filters);
  return rows.map((l) => ({
    id: l.id,
    chapter_id: l.chapterId,
    grade_id: l.gradeId,
    chapter_title: l.chapterTitle,
    chapter_symbol: l.chapterSymbol,
    order_index: l.orderIndex,
    title: l.title,
    slug: l.slug,
    summary: l.summary,
    estimated_minutes: l.estimatedMinutes,
    lesson_kind: l.lessonKind,
    is_published: l.isPublished,
    updated_at: l.updatedAt.toISOString(),
  }));
}

export async function getLessonQuizCandidatesForAdmin(instructorId: string, gradeId?: number) {
  const rows = await listLessonQuizCandidatesAdmin(instructorId, gradeId);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    grade_id: row.gradeId,
    chapter_id: row.chapterId,
    duration_minutes: row.durationMinutes,
    question_count: row.questionCount,
  }));
}

export async function getLessonDetailForAdmin(instructorId: string, id: string) {
  const lesson = await findLessonByIdAdmin(instructorId, id);
  if (!lesson) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học.');
  }
  return {
    id: lesson.id,
    chapter_id: lesson.chapterId,
    grade_id: lesson.gradeId,
    chapter_title: lesson.chapterTitle,
    order_index: lesson.orderIndex,
    title: lesson.title,
    slug: lesson.slug,
    summary: lesson.summary,
    content_md: lesson.contentMd,
    mindmap_url: lesson.mindmapUrl,
    estimated_minutes: lesson.estimatedMinutes,
    lesson_kind: lesson.lessonKind,
    is_published: lesson.isPublished,
    end_quiz_exam_id: lesson.endQuizExamId ?? null,
    end_quiz_exam_title: lesson.endQuizExamTitle ?? null,
    updated_at: lesson.updatedAt.toISOString(),
  };
}

export async function createLesson(instructorId: string, input: CreateLessonBody) {
  const chapter = await findChapterByIdForInstructor(instructorId, input.chapter_id);
  if (!chapter) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy chương học đã chọn.');
  }

  let slug = input.slug?.trim() || slugifyVietnamese(input.title);
  const existing = await findLessonBySlugAdmin(slug);
  if (existing) {
    if (input.slug) {
      throw new AppError(409, 'CONFLICT', 'Slug bài học đã tồn tại.');
    }
    slug = `${slug}-${crypto.randomBytes(2).toString('hex')}`;
  }

  const { lesson: created, endQuizExamId, endQuizExamTitle } = createLessonRecordWithQuizAtomic({
    instructorId,
    chapterId: input.chapter_id,
    gradeId: chapter.gradeId,
    orderIndex: input.order_index,
    title: input.title.trim(),
    slug,
    summary: input.summary?.trim() || null,
    contentMd: input.content_md,
    mindmapUrl: input.mindmap_url ?? null,
    estimatedMinutes: input.estimated_minutes,
    lessonKind: input.lesson_kind,
    isPublished: input.is_published,
    updatedBy: instructorId,
    endQuizExamId: input.end_quiz_exam_id,
  });

  return {
    id: created.id,
    chapter_id: created.chapterId,
    grade_id: chapter.gradeId,
    chapter_title: chapter.title,
    order_index: created.orderIndex,
    title: created.title,
    slug: created.slug,
    summary: created.summary,
    content_md: created.contentMd,
    mindmap_url: created.mindmapUrl,
    estimated_minutes: created.estimatedMinutes,
    lesson_kind: created.lessonKind,
    is_published: created.isPublished,
    end_quiz_exam_id: endQuizExamId,
    end_quiz_exam_title: endQuizExamTitle,
    updated_at: created.updatedAt.toISOString(),
  };
}

export async function updateLesson(instructorId: string, id: string, input: UpdateLessonBody) {
  const existing = await findLessonByIdAdmin(instructorId, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học.');
  }

  let targetGradeId = existing.gradeId;
  let targetChapterTitle = existing.chapterTitle;

  if (input.chapter_id && input.chapter_id !== existing.chapterId) {
    const ch = await findChapterByIdForInstructor(instructorId, input.chapter_id);
    if (!ch) {
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy chương học đã chọn.');
    }
    targetGradeId = ch.gradeId;
    targetChapterTitle = ch.title;
  }

  if (input.slug && input.slug !== existing.slug) {
    const conflict = await findLessonBySlugAdmin(input.slug);
    if (conflict) {
      throw new AppError(409, 'CONFLICT', 'Slug bài học đã tồn tại.');
    }
  }

  const result = updateLessonRecordWithQuizAtomic(
    instructorId,
    id,
    targetGradeId,
    {
      ...(input.chapter_id !== undefined ? { chapterId: input.chapter_id } : {}),
      ...(input.order_index !== undefined ? { orderIndex: input.order_index } : {}),
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.slug !== undefined ? { slug: input.slug.trim() } : {}),
      ...(input.summary !== undefined
        ? { summary: input.summary ? input.summary.trim() : null }
        : {}),
      ...(input.content_md !== undefined ? { contentMd: input.content_md } : {}),
      ...(input.mindmap_url !== undefined ? { mindmapUrl: input.mindmap_url } : {}),
      ...(input.estimated_minutes !== undefined ? { estimatedMinutes: input.estimated_minutes } : {}),
      ...(input.lesson_kind !== undefined ? { lessonKind: input.lesson_kind } : {}),
      ...(input.is_published !== undefined ? { isPublished: input.is_published } : {}),
      updatedBy: instructorId,
    },
    input.end_quiz_exam_id,
  );

  if (!result) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học.');
  }

  const { lesson: updated, endQuizExamId, endQuizExamTitle } = result;

  return {
    id: updated.id,
    chapter_id: updated.chapterId,
    grade_id: targetGradeId,
    chapter_title: targetChapterTitle,
    order_index: updated.orderIndex,
    title: updated.title,
    slug: updated.slug,
    summary: updated.summary,
    content_md: updated.contentMd,
    mindmap_url: updated.mindmapUrl,
    estimated_minutes: updated.estimatedMinutes,
    lesson_kind: updated.lessonKind,
    is_published: updated.isPublished,
    end_quiz_exam_id: endQuizExamId,
    end_quiz_exam_title: endQuizExamTitle,
    updated_at: updated.updatedAt.toISOString(),
  };
}

export async function deleteLesson(instructorId: string, id: string) {
  const existing = await findLessonByIdAdmin(instructorId, id);
  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học.');
  }

  if (existing.isPublished) {
    throw new AppError(
      409,
      'CONFLICT',
      'Chỉ được xóa bài học nháp chưa có học sinh học. Với bài đã xuất bản, hãy chọn gỡ xuất bản.',
    );
  }

  const progressCount = await countLessonProgress(id);
  if (progressCount > 0) {
    throw new AppError(
      409,
      'CONFLICT',
      'Chỉ được xóa bài học nháp chưa có học sinh học. Với bài đã xuất bản, hãy chọn gỡ xuất bản.',
    );
  }

  const deleted = await deleteLessonRecord(instructorId, id);
  if (!deleted) {
    throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bài học.');
  }
  return { deleted: true, id: deleted.id };
}
