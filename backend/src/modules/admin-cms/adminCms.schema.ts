import { z } from 'zod';

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const idParamSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

export const listChaptersQuerySchema = z.object({
  grade: z
    .preprocess((v) => (v === '' || v === undefined ? undefined : Number(v)), z.number().int().optional())
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
});

export const createChapterBodySchema = z.object({
  grade_id: z
    .number()
    .int()
    .refine((v) => v === 10 || v === 11 || v === 12, 'Khối lớp phải là 10, 11 hoặc 12.'),
  order_index: z.number().int().min(1).max(99).default(1),
  symbol: z.string().trim().min(1).max(4).optional().nullable(),
  title: z.string().trim().min(2, 'Tên chương cần ít nhất 2 ký tự.').max(255),
  slug: z.string().trim().min(2).max(255).regex(slugRegex, 'Slug chỉ gồm chữ thường, số và dấu gạch ngang.').optional(),
  description: z.string().trim().max(1000).optional().nullable(),
  is_published: z.boolean().default(true),
});

export const updateChapterBodySchema = createChapterBodySchema.partial();

export const lessonKindSchema = z.enum(['curriculum', 'everyday']);

export const listLessonsQuerySchema = z.object({
  grade: z
    .preprocess((v) => (v === '' || v === undefined ? undefined : Number(v)), z.number().int().optional())
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
  chapter_id: z.string().trim().optional(),
  status: z.enum(['all', 'published', 'draft']).default('all'),
  kind: z.enum(['all', 'curriculum', 'everyday']).default('all'),
});

export const listLessonQuizCandidatesQuerySchema = z.object({
  grade: z
    .preprocess((v) => (v === '' || v === undefined ? undefined : Number(v)), z.number().int().optional())
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
});

export const createLessonBodySchema = z.object({
  chapter_id: z.string().trim().min(1, 'Vui lòng chọn chương học.'),
  order_index: z.number().int().min(1).max(999).default(1),
  title: z.string().trim().min(2, 'Tên bài học cần ít nhất 2 ký tự.').max(255),
  slug: z.string().trim().min(2).max(255).regex(slugRegex, 'Slug chỉ gồm chữ thường, số và dấu gạch ngang.').optional(),
  summary: z.string().trim().max(1000).optional().nullable(),
  content_md: z.string().min(1, 'Nội dung bài học không được để trống.').max(100_000),
  mindmap_url: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z
      .string()
      .url('URL sơ đồ tư duy không hợp lệ.')
      .refine((u) => {
        try {
          const parsed = new URL(u);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      }, 'URL sơ đồ tư duy chỉ chấp nhận giao thức http:// hoặc https://.')
      .nullable()
      .optional(),
  ),
  estimated_minutes: z.number().int().min(1).max(240).default(15),
  lesson_kind: lessonKindSchema.default('curriculum'),
  is_published: z.boolean().default(false),
  end_quiz_exam_id: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
    z.string().trim().min(1).max(100).nullable().optional(),
  ),
});

export const updateLessonBodySchema = createLessonBodySchema.partial();

export type CreateChapterBody = z.infer<typeof createChapterBodySchema>;
export type UpdateChapterBody = z.infer<typeof updateChapterBodySchema>;
export type CreateLessonBody = z.infer<typeof createLessonBodySchema>;
export type UpdateLessonBody = z.infer<typeof updateLessonBodySchema>;
