import { z } from 'zod';

export const listExamsQuerySchema = z.object({
  grade: z
    .preprocess(
      (v) => (v === '' || v === undefined ? undefined : Number(v)),
      z.number().int().optional(),
    )
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
  category: z
    .preprocess(
      (v) => (v === '' || v === undefined || v === 'all' ? undefined : v),
      z.enum(['practice', 'chapter_test', 'semester', 'thpt_mock']).optional(),
    ),
});

export const examIdParamsSchema = z.object({
  examId: z.string().trim().min(1).max(100),
});

export const attemptIdParamsSchema = z.object({
  attemptId: z.string().trim().min(1).max(100),
});

export const saveDraftBodySchema = z.object({
  answers: z
    .record(
      z.string().trim().min(1).max(100),
      z.union([
        z.string().max(200),
        z.record(z.string().trim().min(1).max(20), z.boolean()),
        z.null(),
      ]),
    )
    .refine((rec) => Object.keys(rec).length <= 200, {
      message: 'Số lượng câu trả lời vượt quá giới hạn cho phép.',
    }),
});

export const submitAttemptBodySchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string().trim().min(1).max(100),
        value: z.union([
          z.string(),
          z.number(),
          z.boolean(),
          z.record(z.string(), z.union([z.boolean(), z.string(), z.number()])),
          z.null(),
        ]),
      }),
    )
    .max(200),
});

export type SaveDraftBody = z.infer<typeof saveDraftBodySchema>;
export type SubmitAttemptBody = z.infer<typeof submitAttemptBodySchema>;
