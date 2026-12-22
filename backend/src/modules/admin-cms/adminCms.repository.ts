import { and, asc, count, desc, eq, ne, sql } from 'drizzle-orm';
import { db } from '../../db/index.js';
import {
  chapters,
  examQuestions,
  exams,
  gameRooms,
  grades,
  lessonProgress,
  lessonQuizzes,
  lessons,
  materials,
  type LessonKind,
} from '../../db/schema.js';
import { AppError } from '../../utils/errors.js';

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

export async function getAdminOverviewCounts(instructorId: string) {
  const [chapterRows, lessonRows, materialRows, examRows, activeGameRoomRows] = await Promise.all([
    db
      .select({
        id: chapters.id,
        title: chapters.title,
        gradeId: chapters.gradeId,
        isPublished: chapters.isPublished,
      })
      .from(chapters)
      .where(eq(chapters.instructorId, instructorId)),
    db
      .select({
        id: lessons.id,
        title: lessons.title,
        slug: lessons.slug,
        isPublished: lessons.isPublished,
        updatedAt: lessons.updatedAt,
        chapterId: lessons.chapterId,
      })
      .from(lessons)
      .where(eq(lessons.instructorId, instructorId))
      .orderBy(desc(lessons.updatedAt)),
    db
      .select({
        id: materials.id,
        isPublished: materials.isPublished,
      })
      .from(materials)
      .where(eq(materials.instructorId, instructorId)),
    db
      .select({
        id: exams.id,
        title: exams.title,
        gradeId: exams.gradeId,
        category: exams.category,
        durationMinutes: exams.durationMinutes,
        isPublished: exams.isPublished,
      })
      .from(exams)
      .where(eq(exams.instructorId, instructorId))
      .orderBy(desc(sql`rowid`)),
    db
      .select({ id: gameRooms.id })
      .from(gameRooms)
      .where(and(eq(gameRooms.hostId, instructorId), ne(gameRooms.status, 'finished'))),
  ]);

  const chapterMap = new Map<string, { title: string; gradeId: number }>();
  for (const ch of chapterRows) {
    chapterMap.set(ch.id, { title: ch.title, gradeId: ch.gradeId });
  }

  return {
    stats: {
      total_chapters: chapterRows.length,
      published_lessons: lessonRows.filter((l) => l.isPublished).length,
      draft_lessons: lessonRows.filter((l) => !l.isPublished).length,
      total_materials: materialRows.length,
      published_materials: materialRows.filter((m) => m.isPublished).length,
      total_exams: examRows.length,
      published_exams: examRows.filter((e) => e.isPublished).length,
      active_game_rooms: activeGameRoomRows.length,
    },
    recent_lessons: lessonRows.slice(0, 6).map((l) => {
      const ch = chapterMap.get(l.chapterId);
      return {
        id: l.id,
        title: l.title,
        slug: l.slug,
        is_published: l.isPublished,
        grade_id: ch?.gradeId ?? null,
        chapter_title: ch?.title ?? null,
        updated_at: l.updatedAt.toISOString(),
      };
    }),
    recent_exams: examRows.slice(0, 5).map((e) => ({
      id: e.id,
      title: e.title,
      grade_id: e.gradeId,
      category: e.category,
      duration_minutes: e.durationMinutes,
      is_published: e.isPublished,
    })),
  };
}

export async function listChaptersAdmin(instructorId: string, gradeId?: number) {
  const whereClause =
    gradeId !== undefined
      ? and(eq(chapters.instructorId, instructorId), eq(chapters.gradeId, gradeId))
      : eq(chapters.instructorId, instructorId);

  return db
    .select({
      id: chapters.id,
      gradeId: chapters.gradeId,
      orderIndex: chapters.orderIndex,
      symbol: chapters.symbol,
      title: chapters.title,
      slug: chapters.slug,
      description: chapters.description,
      isPublished: chapters.isPublished,
      lessonCount: sql<number>`count(${lessons.id})`.mapWith(Number),
    })
    .from(chapters)
    .leftJoin(lessons, eq(lessons.chapterId, chapters.id))
    .where(whereClause)
    .groupBy(chapters.id)
    .orderBy(asc(chapters.gradeId), asc(chapters.orderIndex));
}

export async function findChapterByIdForInstructor(instructorId: string, id: string) {
  const rows = await db
    .select()
    .from(chapters)
    .where(and(eq(chapters.id, id), eq(chapters.instructorId, instructorId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function countLessonsInChapter(chapterId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(lessons)
    .where(eq(lessons.chapterId, chapterId));
  return Number(rows[0]?.count ?? 0);
}

export async function findChapterBySlug(slug: string) {
  const rows = await db.select({ id: chapters.id }).from(chapters).where(eq(chapters.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function createChapterRecord(input: {
  instructorId: string;
  gradeId: number;
  orderIndex: number;
  symbol: string | null;
  title: string;
  slug: string;
  description: string | null;
  isPublished: boolean;
}) {
  const rows = await db.insert(chapters).values(input).returning();
  return rows[0]!;
}

export async function updateChapterRecord(
  instructorId: string,
  id: string,
  patch: Partial<{
    gradeId: number;
    orderIndex: number;
    symbol: string | null;
    title: string;
    slug: string;
    description: string | null;
    isPublished: boolean;
  }>,
) {
  const rows = await db
    .update(chapters)
    .set(patch)
    .where(and(eq(chapters.id, id), eq(chapters.instructorId, instructorId)))
    .returning();
  return rows[0] ?? null;
}

export async function deleteChapterRecord(instructorId: string, id: string) {
  const rows = await db
    .delete(chapters)
    .where(and(eq(chapters.id, id), eq(chapters.instructorId, instructorId)))
    .returning({ id: chapters.id });
  return rows[0] ?? null;
}

export async function listLessonsAdmin(
  instructorId: string,
  filters: {
    gradeId?: number;
    chapterId?: string;
    status: 'all' | 'published' | 'draft';
    kind?: 'all' | LessonKind;
  },
) {
  const conditions = [
    eq(lessons.instructorId, instructorId),
    eq(chapters.instructorId, instructorId),
  ];
  if (filters.gradeId !== undefined) conditions.push(eq(chapters.gradeId, filters.gradeId));
  if (filters.chapterId) conditions.push(eq(lessons.chapterId, filters.chapterId));
  if (filters.status === 'published') conditions.push(eq(lessons.isPublished, true));
  if (filters.status === 'draft') conditions.push(eq(lessons.isPublished, false));
  if (filters.kind && filters.kind !== 'all') conditions.push(eq(lessons.lessonKind, filters.kind));

  return db
    .select({
      id: lessons.id,
      chapterId: lessons.chapterId,
      orderIndex: lessons.orderIndex,
      title: lessons.title,
      slug: lessons.slug,
      summary: lessons.summary,
      estimatedMinutes: lessons.estimatedMinutes,
      lessonKind: lessons.lessonKind,
      isPublished: lessons.isPublished,
      updatedAt: lessons.updatedAt,
      gradeId: chapters.gradeId,
      chapterTitle: chapters.title,
      chapterSymbol: chapters.symbol,
    })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .where(and(...conditions))
    .orderBy(asc(chapters.gradeId), asc(chapters.orderIndex), asc(lessons.orderIndex));
}

export async function findLessonByIdAdmin(instructorId: string, id: string) {
  const rows = await db
    .select({
      id: lessons.id,
      chapterId: lessons.chapterId,
      orderIndex: lessons.orderIndex,
      title: lessons.title,
      slug: lessons.slug,
      summary: lessons.summary,
      contentMd: lessons.contentMd,
      mindmapUrl: lessons.mindmapUrl,
      estimatedMinutes: lessons.estimatedMinutes,
      lessonKind: lessons.lessonKind,
      isPublished: lessons.isPublished,
      updatedBy: lessons.updatedBy,
      updatedAt: lessons.updatedAt,
      gradeId: chapters.gradeId,
      chapterTitle: chapters.title,
      endQuizExamId: lessonQuizzes.examId,
      endQuizExamTitle: exams.title,
    })
    .from(lessons)
    .innerJoin(chapters, eq(lessons.chapterId, chapters.id))
    .leftJoin(lessonQuizzes, eq(lessonQuizzes.lessonId, lessons.id))
    .leftJoin(exams, eq(exams.id, lessonQuizzes.examId))
    .where(and(eq(lessons.id, id), eq(lessons.instructorId, instructorId)))
    .limit(1);

  return rows[0] ?? null;
}

export async function listLessonQuizCandidatesAdmin(instructorId: string, gradeId?: number) {
  const conditions = [
    eq(exams.instructorId, instructorId),
    eq(exams.category, 'practice'),
    eq(exams.isPublished, true),
  ];
  if (gradeId !== undefined) {
    conditions.push(eq(exams.gradeId, gradeId));
  }

  const rows = await db
    .select({
      id: exams.id,
      title: exams.title,
      gradeId: exams.gradeId,
      chapterId: exams.chapterId,
      durationMinutes: exams.durationMinutes,
      questionCount: sql<number>`count(${examQuestions.questionId})`.mapWith(Number),
    })
    .from(exams)
    .innerJoin(examQuestions, eq(examQuestions.examId, exams.id))
    .where(and(...conditions))
    .groupBy(exams.id)
    .orderBy(asc(exams.gradeId), asc(exams.title));

  return rows.filter((row) => row.questionCount >= 3 && row.questionCount <= 5);
}

export async function findLessonBySlugAdmin(slug: string) {
  const rows = await db.select({ id: lessons.id }).from(lessons).where(eq(lessons.slug, slug)).limit(1);
  return rows[0] ?? null;
}

export async function countLessonProgress(lessonId: string): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(lessonProgress)
    .where(eq(lessonProgress.lessonId, lessonId));
  return Number(rows[0]?.count ?? 0);
}

type AdminCmsTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function validateAndUpsertLessonQuizTx(
  tx: AdminCmsTx,
  instructorId: string,
  lessonId: string,
  targetGradeId: number,
  examId: string,
): { endQuizExamId: string; endQuizExamTitle: string } {
  const exam = tx
    .select({
      id: exams.id,
      instructorId: exams.instructorId,
      gradeId: exams.gradeId,
      category: exams.category,
      isPublished: exams.isPublished,
      title: exams.title,
    })
    .from(exams)
    .where(eq(exams.id, examId))
    .get();

  if (!exam || exam.instructorId !== instructorId) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Không tìm thấy đề luyện tập hợp lệ thuộc quyền quản lý của bạn.',
    );
  }
  if (exam.category !== 'practice') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Bài kiểm tra cuối bài chỉ hỗ trợ đề thuộc loại luyện tập (practice).',
    );
  }
  if (!exam.isPublished) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Chỉ có thể gắn đề luyện tập đã xuất bản làm bài kiểm tra cuối bài.',
    );
  }
  if (exam.gradeId !== targetGradeId) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Đề kiểm tra cuối bài phải cùng khối lớp với chương của bài học.',
    );
  }

  const questionCount =
    tx
      .select({ value: count() })
      .from(examQuestions)
      .where(eq(examQuestions.examId, exam.id))
      .get()?.value ?? 0;

  if (questionCount < 3 || questionCount > 5) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Đề kiểm tra cuối bài cần có từ 3 đến 5 câu hỏi.',
    );
  }

  const now = new Date();
  tx.insert(lessonQuizzes)
    .values({
      lessonId,
      examId: exam.id,
      instructorId,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: lessonQuizzes.lessonId,
      set: {
        examId: exam.id,
        instructorId,
        updatedAt: now,
      },
    })
    .run();

  return { endQuizExamId: exam.id, endQuizExamTitle: exam.title };
}

export function createLessonRecordWithQuizAtomic(input: {
  instructorId: string;
  chapterId: string;
  gradeId: number;
  orderIndex: number;
  title: string;
  slug: string;
  summary: string | null;
  contentMd: string;
  mindmapUrl: string | null;
  estimatedMinutes: number;
  lessonKind: LessonKind;
  isPublished: boolean;
  updatedBy: string;
  endQuizExamId?: string | null;
}) {
  return db.transaction(
    (tx) => {
      const created = tx
        .insert(lessons)
        .values({
          instructorId: input.instructorId,
          chapterId: input.chapterId,
          orderIndex: input.orderIndex,
          title: input.title,
          slug: input.slug,
          summary: input.summary,
          contentMd: input.contentMd,
          mindmapUrl: input.mindmapUrl,
          estimatedMinutes: input.estimatedMinutes,
          lessonKind: input.lessonKind,
          isPublished: input.isPublished,
          updatedBy: input.updatedBy,
          updatedAt: new Date(),
        })
        .returning()
        .get();

      if (!created) {
        throw new Error('Failed to create lesson record');
      }

      let endQuizExamId: string | null = null;
      let endQuizExamTitle: string | null = null;

      if (typeof input.endQuizExamId === 'string' && input.endQuizExamId.length > 0) {
        const linked = validateAndUpsertLessonQuizTx(
          tx,
          input.instructorId,
          created.id,
          input.gradeId,
          input.endQuizExamId,
        );
        endQuizExamId = linked.endQuizExamId;
        endQuizExamTitle = linked.endQuizExamTitle;
      }

      return { lesson: created, endQuizExamId, endQuizExamTitle };
    },
    { behavior: 'immediate' },
  );
}

export function updateLessonRecordWithQuizAtomic(
  instructorId: string,
  id: string,
  targetGradeId: number,
  patch: Partial<{
    chapterId: string;
    orderIndex: number;
    title: string;
    slug: string;
    summary: string | null;
    contentMd: string;
    mindmapUrl: string | null;
    estimatedMinutes: number;
    lessonKind: LessonKind;
    isPublished: boolean;
    updatedBy: string;
    updatedAt: Date;
  }>,
  endQuizExamIdInput: string | null | undefined,
) {
  return db.transaction(
    (tx) => {
      const updated = tx
        .update(lessons)
        .set({ ...patch, updatedAt: new Date() })
        .where(and(eq(lessons.id, id), eq(lessons.instructorId, instructorId)))
        .returning()
        .get();

      if (!updated) return null;

      let endQuizExamId: string | null = null;
      let endQuizExamTitle: string | null = null;

      if (endQuizExamIdInput === null) {
        tx.delete(lessonQuizzes).where(eq(lessonQuizzes.lessonId, id)).run();
      } else if (typeof endQuizExamIdInput === 'string') {
        const linked = validateAndUpsertLessonQuizTx(
          tx,
          instructorId,
          id,
          targetGradeId,
          endQuizExamIdInput,
        );
        endQuizExamId = linked.endQuizExamId;
        endQuizExamTitle = linked.endQuizExamTitle;
      } else {
        const existingLink = tx
          .select({
            examId: lessonQuizzes.examId,
            examTitle: exams.title,
            examGradeId: exams.gradeId,
          })
          .from(lessonQuizzes)
          .leftJoin(exams, eq(exams.id, lessonQuizzes.examId))
          .where(eq(lessonQuizzes.lessonId, id))
          .get();

        if (existingLink) {
          if (existingLink.examGradeId !== null && existingLink.examGradeId !== targetGradeId) {
            // Chapter moved to a different grade -> clear incompatible quiz link
            tx.delete(lessonQuizzes).where(eq(lessonQuizzes.lessonId, id)).run();
          } else {
            endQuizExamId = existingLink.examId;
            endQuizExamTitle = existingLink.examTitle ?? null;
          }
        }
      }

      return { lesson: updated, endQuizExamId, endQuizExamTitle };
    },
    { behavior: 'immediate' },
  );
}

export async function deleteLessonRecord(instructorId: string, id: string) {
  const rows = await db
    .delete(lessons)
    .where(
      and(
        eq(lessons.id, id),
        eq(lessons.instructorId, instructorId),
        eq(lessons.isPublished, false),
      ),
    )
    .returning({ id: lessons.id });
  return rows[0] ?? null;
}
