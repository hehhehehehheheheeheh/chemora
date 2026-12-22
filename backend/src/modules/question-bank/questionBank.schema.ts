import { z } from 'zod';
import {
  adminExamQuestionInputSchema,
  type AdminExamQuestionInput,
} from '../admin-exams/adminExams.schema.js';

const gradeIdSchema = z
  .number({ message: 'Khối lớp phải là 10, 11 hoặc 12.' })
  .int('Khối lớp phải là 10, 11 hoặc 12.')
  .refine((v) => v === 10 || v === 11 || v === 12, {
    message: 'Khối lớp phải là 10, 11 hoặc 12.',
  });

const optionalChapterIdSchema = z
  .union([z.string().trim().max(100), z.null(), z.undefined()])
  .transform((val) => (val && val.length > 0 ? val : null));

const requiredTopicSchema = z
  .string({ message: 'Chuyên đề không được để trống.' })
  .trim()
  .min(1, 'Chuyên đề không được để trống.')
  .max(120, 'Chuyên đề tối đa 120 ký tự.');

export const questionBankIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

export const listQuestionBankQuerySchema = z.object({
  grade: z
    .preprocess(
      (v) => (v === '' || v === undefined || v === 'all' ? undefined : Number(v)),
      z.number().int().optional(),
    )
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
  chapter_id: z.preprocess(
    (v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined),
    z.string().max(100).optional(),
  ),
  topic: z.preprocess(
    (v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined),
    z.string().max(120).optional(),
  ),
  type: z.preprocess(
    (v) => (v === '' || v === undefined || v === 'all' ? undefined : v),
    z.enum(['mcq', 'true_false_4', 'short_calc']).optional(),
  ),
  difficulty: z.preprocess(
    (v) => (v === '' || v === undefined || v === 'all' ? undefined : v),
    z.enum(['easy', 'medium', 'hard', 'expert']).optional(),
  ),
  search: z.preprocess(
    (v) => (typeof v === 'string' && v.trim().length > 0 ? v.trim() : undefined),
    z.string().max(200).optional(),
  ),
});

export interface ParsedQuestionBankItemInput {
  grade_id: number;
  chapter_id: string | null;
  topic: string;
  default_points: number;
  question: AdminExamQuestionInput;
}

const rawQuestionBankItemSchema = z.object({
  grade_id: gradeIdSchema,
  chapter_id: optionalChapterIdSchema,
  topic: requiredTopicSchema,
  default_points: z.unknown().optional(),
  points: z.unknown().optional(),
  type: z.unknown(),
  difficulty: z.unknown().optional(),
  explanation_md: z.unknown().optional(),
  content_json: z.unknown(),
  answer_key_json: z.unknown(),
});

export const upsertQuestionBankItemBodySchema: z.ZodType<
  ParsedQuestionBankItemInput,
  z.ZodTypeDef,
  unknown
> = rawQuestionBankItemSchema.transform((raw, ctx) => {
  const usesDefaultPointsField = raw.default_points !== undefined;
  const candidatePoints = usesDefaultPointsField
    ? raw.default_points
    : raw.points !== undefined
      ? raw.points
      : 0.25;

  const parsedQuestion = adminExamQuestionInputSchema.safeParse({
    type: raw.type,
    difficulty: raw.difficulty,
    points: candidatePoints,
    topic: raw.topic,
    bank_item_id: null,
    explanation_md: raw.explanation_md,
    content_json: raw.content_json,
    answer_key_json: raw.answer_key_json,
  });

  if (!parsedQuestion.success) {
    for (const issue of parsedQuestion.error.issues) {
      const mappedPath =
        usesDefaultPointsField && issue.path[0] === 'points'
          ? ['default_points', ...issue.path.slice(1)]
          : issue.path;
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: mappedPath,
        message: issue.message,
      });
    }
    return z.NEVER;
  }

  return {
    grade_id: raw.grade_id,
    chapter_id: raw.chapter_id,
    topic: raw.topic,
    default_points: Number(parsedQuestion.data.points.toFixed(2)),
    question: parsedQuestion.data,
  };
});

export const importQuestionBankBodySchema = z.preprocess(
  (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return input;
    }
    const obj = input as Record<string, unknown>;
    if (!Array.isArray(obj.items)) {
      return input;
    }
    const defaultGradeId = obj.grade_id;
    const defaultChapterId = obj.chapter_id;
    const defaultTopic = obj.topic;

    return {
      items: obj.items.map((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
          return item;
        }
        const record = item as Record<string, unknown>;
        return {
          ...record,
          ...(record.grade_id === undefined && defaultGradeId !== undefined
            ? { grade_id: defaultGradeId }
            : {}),
          ...(record.chapter_id === undefined && defaultChapterId !== undefined
            ? { chapter_id: defaultChapterId }
            : {}),
          ...(record.topic === undefined && defaultTopic !== undefined
            ? { topic: defaultTopic }
            : {}),
        };
      }),
    };
  },
  z.object({
    items: z
      .array(upsertQuestionBankItemBodySchema)
      .min(1, 'Danh sách nhập phải có ít nhất 1 câu hỏi.')
      .max(100, 'Mỗi lần nhập tối đa 100 câu hỏi.'),
  }),
);

export const sampleQuestionBankBodySchema = z
  .object({
    grade_id: gradeIdSchema,
    chapter_id: optionalChapterIdSchema,
    topic: z
      .union([z.string().trim().max(120), z.null(), z.undefined()])
      .transform((val) => (val && val.length > 0 ? val : null)),
    know_count: z
      .number({ message: 'Số câu mức Biết phải là số nguyên.' })
      .int('Số câu mức Biết phải là số nguyên.')
      .min(0, 'Số câu mức Biết không được âm.')
      .max(50, 'Số câu mức Biết tối đa là 50.')
      .default(0),
    understand_count: z
      .number({ message: 'Số câu mức Hiểu phải là số nguyên.' })
      .int('Số câu mức Hiểu phải là số nguyên.')
      .min(0, 'Số câu mức Hiểu không được âm.')
      .max(50, 'Số câu mức Hiểu tối đa là 50.')
      .default(0),
    apply_count: z
      .number({ message: 'Số câu mức Vận dụng phải là số nguyên.' })
      .int('Số câu mức Vận dụng phải là số nguyên.')
      .min(0, 'Số câu mức Vận dụng không được âm.')
      .max(50, 'Số câu mức Vận dụng tối đa là 50.')
      .default(0),
    exclude_ids: z
      .array(z.string().trim().min(1).max(100))
      .max(500, 'Danh sách loại trừ tối đa 500 câu hỏi.')
      .optional()
      .default([]),
  })
  .superRefine((data, ctx) => {
    const total = data.know_count + data.understand_count + data.apply_count;
    if (total < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['know_count'],
        message: 'Tổng số câu hỏi cần sinh phải ít nhất là 1.',
      });
    }
    if (total > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['apply_count'],
        message: 'Tổng số câu hỏi cần sinh mỗi lần tối đa là 100.',
      });
    }
  });

export type ListQuestionBankQuery = z.infer<typeof listQuestionBankQuerySchema>;
export type ImportQuestionBankBody = z.infer<typeof importQuestionBankBodySchema>;
export type SampleQuestionBankBody = z.infer<typeof sampleQuestionBankBodySchema>;
