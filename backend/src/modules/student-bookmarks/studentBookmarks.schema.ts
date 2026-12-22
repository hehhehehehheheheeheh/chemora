import { z } from 'zod';

export const BOOKMARK_KINDS = ['formula', 'lesson', 'material'] as const;

export const bookmarkKindSchema = z.enum(BOOKMARK_KINDS, {
  errorMap: () => ({
    message: 'Loại dấu trang không hợp lệ. Chỉ chấp nhận formula, lesson hoặc material.',
  }),
});

const SAFE_RESOURCE_ID_REGEX = /^[a-zA-Z0-9_-]{1,120}$/;
const FORMULA_SLUG_REGEX = /^[a-z0-9-]{2,80}$/;

export const listBookmarksQuerySchema = z.object({
  kind: bookmarkKindSchema.optional(),
});

export const bookmarkParamsSchema = z
  .object({
    kind: bookmarkKindSchema,
    resourceId: z
      .string()
      .trim()
      .min(1, 'Mã tài nguyên không được để trống.')
      .max(120, 'Mã tài nguyên tối đa 120 ký tự.')
      .regex(SAFE_RESOURCE_ID_REGEX, 'Mã tài nguyên chứa ký tự không hợp lệ.'),
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'formula' && !FORMULA_SLUG_REGEX.test(value.resourceId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['resourceId'],
        message: 'Mã công thức phải là slug chữ thường, số và dấu gạch ngang (2-80 ký tự).',
      });
    }
  });

export type ListBookmarksQuery = z.infer<typeof listBookmarksQuerySchema>;
export type BookmarkParams = z.infer<typeof bookmarkParamsSchema>;
