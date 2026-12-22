import { z } from 'zod';

const optionalHttpUrlSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== 'string') return undefined;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  .refine(
    (val) => {
      if (val === undefined) return true;
      if (val.length > 2048) return false;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Đường dẫn ảnh (image_url) phải là URL http:// hoặc https:// hợp lệ.' },
  );

const questionDifficultySchema = z.enum(['easy', 'medium', 'hard', 'expert']).default('medium');

const questionPointsSchema = z
  .number({ message: 'Điểm câu hỏi phải là số.' })
  .finite('Điểm câu hỏi phải là số hữu hạn.')
  .gt(0, 'Điểm câu hỏi phải lớn hơn 0.')
  .max(100, 'Điểm mỗi câu hỏi tối đa là 100.');

const optionalExplanationSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((val) => val === null || val.length <= 10000, {
    message: 'Lời giải chi tiết tối đa 10.000 ký tự.',
  });

const optionalTopicSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((val) => val === null || val.length <= 120, {
    message: 'Chuyên đề tối đa 120 ký tự.',
  });

const optionalBankItemIdSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine((val) => val === null || val.length <= 100, {
    message: 'Mã câu hỏi ngân hàng tối đa 100 ký tự.',
  });

const mcqOptionSchema = z.object({
  id: z
    .string()
    .trim()
    .transform((s) => s.toUpperCase())
    .refine((s) => /^[A-F]$/.test(s), {
      message: 'Mã phương án trắc nghiệm phải là chữ in hoa từ A đến F.',
    }),
  text_md: z
    .string()
    .trim()
    .min(1, 'Nội dung phương án không được để trống.')
    .max(2000, 'Nội dung phương án tối đa 2.000 ký tự.'),
});

const baseMcqQuestionSchema = z.object({
  type: z.literal('mcq'),
  difficulty: questionDifficultySchema,
  points: questionPointsSchema,
  topic: optionalTopicSchema,
  bank_item_id: optionalBankItemIdSchema,
  explanation_md: optionalExplanationSchema,
  content_json: z.object({
    prompt_md: z
      .string()
      .trim()
      .min(1, 'Nội dung câu hỏi không được để trống.')
      .max(5000, 'Nội dung câu hỏi tối đa 5.000 ký tự.'),
    image_url: optionalHttpUrlSchema,
    options: z
      .array(mcqOptionSchema)
      .min(2, 'Câu trắc nghiệm phải có từ 2 đến 6 phương án.')
      .max(6, 'Câu trắc nghiệm phải có từ 2 đến 6 phương án.'),
  }),
  answer_key_json: z.object({
    correct_option: z
      .string()
      .trim()
      .transform((s) => s.toUpperCase())
      .refine((s) => /^[A-F]$/.test(s), {
        message: 'Đáp án đúng của câu trắc nghiệm phải là một mã phương án A–F.',
      }),
  }),
});

const tfStatementSchema = z.object({
  id: z
    .string()
    .trim()
    .transform((s) => s.toLowerCase())
    .refine((s) => s === 'a' || s === 'b' || s === 'c' || s === 'd', {
      message: 'Mã mệnh đề Đúng/Sai phải là a, b, c hoặc d.',
    }),
  text_md: z
    .string()
    .trim()
    .min(1, 'Nội dung mệnh đề không được để trống.')
    .max(2000, 'Nội dung mệnh đề tối đa 2.000 ký tự.'),
});

const baseTrueFalse4QuestionSchema = z.object({
  type: z.literal('true_false_4'),
  difficulty: questionDifficultySchema,
  points: questionPointsSchema,
  topic: optionalTopicSchema,
  bank_item_id: optionalBankItemIdSchema,
  explanation_md: optionalExplanationSchema,
  content_json: z.object({
    prompt_md: z
      .string()
      .trim()
      .min(1, 'Nội dung câu hỏi không được để trống.')
      .max(5000, 'Nội dung câu hỏi tối đa 5.000 ký tự.'),
    image_url: optionalHttpUrlSchema,
    statements: z
      .array(tfStatementSchema)
      .length(4, 'Câu Đúng/Sai phải có đúng 4 mệnh đề (a, b, c, d).'),
  }),
  answer_key_json: z.object({
    answers: z
      .object({
        a: z.boolean({ message: 'Đáp án mệnh đề a phải là kiểu Đúng/Sai (boolean).' }),
        b: z.boolean({ message: 'Đáp án mệnh đề b phải là kiểu Đúng/Sai (boolean).' }),
        c: z.boolean({ message: 'Đáp án mệnh đề c phải là kiểu Đúng/Sai (boolean).' }),
        d: z.boolean({ message: 'Đáp án mệnh đề d phải là kiểu Đúng/Sai (boolean).' }),
      })
      .strict('Đáp án câu Đúng/Sai chỉ được chứa 4 khóa a, b, c, d.'),
  }),
});

const baseShortCalcQuestionSchema = z.object({
  type: z.literal('short_calc'),
  difficulty: questionDifficultySchema,
  points: questionPointsSchema,
  topic: optionalTopicSchema,
  bank_item_id: optionalBankItemIdSchema,
  explanation_md: optionalExplanationSchema,
  content_json: z.object({
    prompt_md: z
      .string()
      .trim()
      .min(1, 'Nội dung câu hỏi không được để trống.')
      .max(5000, 'Nội dung câu hỏi tối đa 5.000 ký tự.'),
    image_url: optionalHttpUrlSchema,
    unit: z
      .union([z.string(), z.null(), z.undefined()])
      .transform((val) => {
        if (typeof val !== 'string') return undefined;
        const trimmed = val.trim();
        return trimmed.length > 0 ? trimmed : undefined;
      })
      .refine((val) => val === undefined || val.length <= 60, {
        message: 'Đơn vị tính tối đa 60 ký tự.',
      }),
  }),
  answer_key_json: z.object({
    expected_value: z
      .number({ message: 'Đáp án số phải là một số hợp lệ.' })
      .finite('Đáp án số phải là số hữu hạn.'),
    tolerance: z
      .number({ message: 'Sai số cho phép phải là một số hợp lệ.' })
      .finite('Sai số cho phép phải là số hữu hạn.')
      .min(0, 'Sai số cho phép không được âm.')
      .default(0.01),
  }),
});

export const adminExamQuestionInputSchema = z
  .discriminatedUnion('type', [
    baseMcqQuestionSchema,
    baseTrueFalse4QuestionSchema,
    baseShortCalcQuestionSchema,
  ])
  .superRefine((q, ctx) => {
    if (q.type === 'mcq') {
      const ids = q.content_json.options.map((o) => o.id);
      const uniqueIds = new Set(ids);
      if (uniqueIds.size !== ids.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['content_json', 'options'],
          message: 'Các mã phương án trắc nghiệm (A–F) không được trùng lặp.',
        });
      }
      if (!uniqueIds.has(q.answer_key_json.correct_option)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['answer_key_json', 'correct_option'],
          message: 'Đáp án đúng phải trùng khớp với một trong các mã phương án hiện có.',
        });
      }
    }

    if (q.type === 'true_false_4') {
      const ids = q.content_json.statements.map((s) => s.id);
      const uniqueIds = new Set(ids);
      if (uniqueIds.size !== 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['content_json', 'statements'],
          message: 'Câu Đúng/Sai phải có đủ 4 mệnh đề duy nhất: a, b, c, d.',
        });
      }
    }
  });

export const listAdminExamsQuerySchema = z.object({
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
  status: z.enum(['all', 'published', 'draft']).default('all'),
});

export const adminExamIdParamsSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

export const upsertAdminExamBodySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, 'Tên đề thi phải có ít nhất 3 ký tự.')
      .max(200, 'Tên đề thi tối đa 200 ký tự.'),
    grade_id: z
      .number({ message: 'Khối lớp phải là 10, 11 hoặc 12.' })
      .int()
      .refine((v) => v === 10 || v === 11 || v === 12, {
        message: 'Khối lớp phải là 10, 11 hoặc 12.',
      }),
    chapter_id: z
      .union([z.string().trim().max(100), z.null(), z.undefined()])
      .transform((val) => (val && val.length > 0 ? val : null)),
    category: z.enum(['practice', 'chapter_test', 'semester', 'thpt_mock']),
    duration_minutes: z
      .number({ message: 'Thời gian làm bài phải là số nguyên dương.' })
      .int('Thời gian làm bài phải là số nguyên.')
      .min(1, 'Thời gian làm bài tối thiểu 1 phút.')
      .max(300, 'Thời gian làm bài tối đa 300 phút.')
      .default(45),
    shuffle_questions: z.boolean().default(false),
    is_published: z.boolean().default(false),
    questions: z
      .array(adminExamQuestionInputSchema)
      .max(100, 'Mỗi đề thi tối đa 100 câu hỏi.'),
  })
  .superRefine((data, ctx) => {
    if (data.is_published && data.questions.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['questions'],
        message: 'Đề thi phải có ít nhất 1 câu hỏi trước khi xuất bản.',
      });
    }
  });

export const publishAdminExamBodySchema = z.object({
  is_published: z.boolean(),
});

export type AdminExamQuestionInput = z.infer<typeof adminExamQuestionInputSchema>;
export type UpsertAdminExamBody = z.infer<typeof upsertAdminExamBodySchema>;
export type ListAdminExamsQuery = z.infer<typeof listAdminExamsQuerySchema>;
export type PublishAdminExamBody = z.infer<typeof publishAdminExamBodySchema>;
