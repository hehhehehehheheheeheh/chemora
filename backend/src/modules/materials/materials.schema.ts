import { z } from 'zod';

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MiB
export const MATERIAL_UPLOAD_BODY_LIMIT = 15 * 1024 * 1024; // 15 MiB JSON envelope for <=10 MiB base64 PDF

export const materialKindSchema = z.enum(['roadmap', 'curriculum', 'outline']);
export const gradeIdSchema = z.union([z.literal(10), z.literal(11), z.literal(12)]);

const optionalNullableTrimmedString = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null));

const createOptionalTrimmedString = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

export const roadmapStepInputSchema = z.object({
  order_index: z.coerce.number().int().min(0).max(1000),
  title: z.string().trim().min(1, 'Tiêu đề bước lộ trình không được để trống.').max(200),
  summary: createOptionalTrimmedString(500),
  lesson_id: createOptionalTrimmedString(100),
});

export const pdfUploadSchema = z.object({
  filename: z.string().trim().min(1, 'Tên tệp PDF không hợp lệ.').max(255),
  content_type: z.literal('application/pdf', {
    errorMap: () => ({ message: 'Chỉ chấp nhận tệp định dạng application/pdf.' }),
  }),
  base64: z.string().min(1, 'Nội dung tệp PDF không được để trống.'),
});

export const materialIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã tài liệu không hợp lệ.').max(100),
});

export const listMaterialsQuerySchema = z.object({
  grade: z
    .union([z.literal(''), z.coerce.number().int()])
    .optional()
    .transform((v) => (v === '' || v === undefined ? undefined : v))
    .refine((v) => v === undefined || v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    }),
  kind: z
    .union([z.literal(''), materialKindSchema])
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
});

export const createMaterialBodySchema = z.object({
  kind: materialKindSchema,
  grade_id: gradeIdSchema,
  title: z
    .string()
    .trim()
    .min(2, 'Tiêu đề tài liệu phải có ít nhất 2 ký tự.')
    .max(200, 'Tiêu đề tài liệu không vượt quá 200 ký tự.'),
  summary: createOptionalTrimmedString(1000),
  body_md: z
    .string()
    .max(100_000, 'Nội dung Markdown không vượt quá 100.000 ký tự.')
    .optional()
    .nullable()
    .transform((v) => (v && v.trim().length > 0 ? v : null)),
  roadmap_steps: z
    .array(roadmapStepInputSchema)
    .max(50, 'Lộ trình không được vượt quá 50 bước.')
    .optional()
    .nullable(),
  pdf_upload: pdfUploadSchema.optional().nullable(),
  is_published: z.boolean().optional().default(false),
});

export const updateMaterialBodySchema = z.object({
  kind: materialKindSchema.optional(),
  grade_id: gradeIdSchema.optional(),
  title: z
    .string()
    .trim()
    .min(2, 'Tiêu đề tài liệu phải có ít nhất 2 ký tự.')
    .max(200, 'Tiêu đề tài liệu không vượt quá 200 ký tự.')
    .optional(),
  summary: optionalNullableTrimmedString(1000),
  body_md: z
    .string()
    .max(100_000, 'Nội dung Markdown không vượt quá 100.000 ký tự.')
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v && v.trim().length > 0 ? v : null)),
  roadmap_steps: z
    .array(roadmapStepInputSchema)
    .max(50, 'Lộ trình không được vượt quá 50 bước.')
    .optional()
    .nullable(),
  pdf_upload: pdfUploadSchema.optional().nullable(),
  remove_pdf: z.boolean().optional().default(false),
  is_published: z.boolean().optional(),
});

export const publishMaterialBodySchema = z
  .object({
    is_published: z.boolean(),
  })
  .strict();

export type ListMaterialsQuery = z.infer<typeof listMaterialsQuerySchema>;
export type CreateMaterialBody = z.infer<typeof createMaterialBodySchema>;
export type UpdateMaterialBody = z.infer<typeof updateMaterialBodySchema>;
export type PublishMaterialBody = z.infer<typeof publishMaterialBodySchema>;
export type PdfUploadInput = z.infer<typeof pdfUploadSchema>;
export type RoadmapStepInput = z.infer<typeof roadmapStepInputSchema>;
