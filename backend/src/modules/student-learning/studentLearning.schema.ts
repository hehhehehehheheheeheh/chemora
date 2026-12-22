import { z } from 'zod';

export const gradeIdParamsSchema = z.object({
  gradeId: z.coerce
    .number()
    .int()
    .refine((v) => v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
});

export const gradeChaptersQuerySchema = z.object({
  kind: z
    .preprocess(
      (v) => (v === '' || v === undefined ? 'all' : v),
      z.enum(['all', 'curriculum', 'everyday']),
    )
    .default('all'),
});

export const lessonSlugParamsSchema = z.object({
  slug: z.string().trim().min(1).max(255),
});

export const lessonIdParamsSchema = z.object({
  lessonId: z.string().trim().min(1).max(100),
});

export const updateLessonProgressBodySchema = z.object({
  status: z.enum(['in_progress', 'completed']),
});
