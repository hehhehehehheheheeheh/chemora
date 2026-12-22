import { z } from 'zod';

export const listMistakesQuerySchema = z.object({
  grade: z
    .preprocess(
      (v) => (v === '' || v === undefined || v === 'all' ? undefined : Number(v)),
      z.number().int().optional(),
    )
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
  chapter_id: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() !== '' && v !== 'all' ? v.trim() : undefined),
    z.string().max(100).optional(),
  ),
  topic: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() !== '' && v !== 'all' ? v.trim() : undefined),
    z.string().max(160).optional(),
  ),
  difficulty: z.preprocess(
    (v) => (v === '' || v === undefined || v === 'all' ? undefined : v),
    z.enum(['easy', 'medium', 'hard', 'expert']).optional(),
  ),
  status: z.preprocess(
    (v) => (v === '' || v === undefined ? 'all' : v),
    z.enum(['all', 'unresolved', 'resolved']),
  ),
  search: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : undefined),
    z.string().max(200).optional(),
  ),
});

export const questionIdParamsSchema = z.object({
  questionId: z.string().trim().min(1).max(100),
});

export const updateMistakeBodySchema = z.object({
  is_resolved: z.boolean(),
});

export const retryMistakeBodySchema = z.object({
  value: z.union([
    z.string().max(200),
    z.number(),
    z.boolean(),
    z.record(z.string().trim().min(1).max(20), z.boolean()),
    z.null(),
  ]),
});

export type ListMistakesQuery = z.infer<typeof listMistakesQuerySchema>;
export type UpdateMistakeBody = z.infer<typeof updateMistakeBodySchema>;
export type RetryMistakeBody = z.infer<typeof retryMistakeBodySchema>;
