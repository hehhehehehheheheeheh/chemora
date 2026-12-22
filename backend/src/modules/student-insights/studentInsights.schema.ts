import { z } from 'zod';

export const studentInsightsQuerySchema = z.object({
  grade: z
    .preprocess(
      (v) => (v === '' || v === undefined || v === 'all' ? undefined : Number(v)),
      z.number().int().optional(),
    )
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
});

export type StudentInsightsQuery = z.infer<typeof studentInsightsQuerySchema>;
