import { z } from 'zod';

const ISO_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|[+-]\d{2}:\d{2})?$/;

function isValidIsoDateTime(value: string): boolean {
  const match = ISO_DATETIME_RE.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  if (hour > 23 || minute > 59 || second > 59) return false;

  // Verify calendar day didn't roll over (e.g. Feb 31 -> Mar 3)
  const checkUtc = new Date(Date.UTC(year, month - 1, day));
  if (
    checkUtc.getUTCFullYear() !== year ||
    checkUtc.getUTCMonth() !== month - 1 ||
    checkUtc.getUTCDate() !== day
  ) {
    return false;
  }

  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

export const gradeIdSchema = z.union([z.literal(10), z.literal(11), z.literal(12)], {
  errorMap: () => ({ message: 'Khối lớp phải là 10, 11 hoặc 12.' }),
});

export const archivedFilterSchema = z.enum(['active', 'archived', 'all'], {
  message: 'Bộ lọc trạng thái lưu trữ phải là active, archived hoặc all.',
});

export const listAdminClassesQuerySchema = z.object({
  archived: archivedFilterSchema.default('active'),
});

export const classIdParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã lớp học không hợp lệ.').max(100),
});

export const classMemberParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã lớp học không hợp lệ.').max(100),
  studentId: z.string().trim().min(1, 'Mã học sinh không hợp lệ.').max(100),
});

export const classAssignmentParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã lớp học không hợp lệ.').max(100),
  assignmentId: z.string().trim().min(1, 'Mã bài tập không hợp lệ.').max(100),
});

export const assignmentFeedbackParamSchema = z.object({
  id: z.string().trim().min(1, 'Mã lớp học không hợp lệ.').max(100),
  assignmentId: z.string().trim().min(1, 'Mã bài tập không hợp lệ.').max(100),
  studentId: z.string().trim().min(1, 'Mã học sinh không hợp lệ.').max(100),
});

export const createClassBodySchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Tên lớp học phải có ít nhất 3 ký tự.')
    .max(120, 'Tên lớp học không vượt quá 120 ký tự.'),
  grade_id: gradeIdSchema,
  description: z
    .string()
    .trim()
    .max(500, 'Mô tả lớp học không vượt quá 500 ký tự.')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateClassBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, 'Tên lớp học phải có ít nhất 3 ký tự.')
      .max(120, 'Tên lớp học không vượt quá 120 ký tự.')
      .optional(),
    grade_id: gradeIdSchema.optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Mô tả lớp học không vượt quá 500 ký tự.')
      .optional()
      .nullable()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    is_archived: z.boolean({ message: 'Trạng thái lưu trữ phải là kiểu boolean.' }).optional(),
  })
  .refine(
    (val) =>
      val.name !== undefined ||
      val.grade_id !== undefined ||
      val.description !== undefined ||
      val.is_archived !== undefined,
    { message: 'Vui lòng cung cấp ít nhất một thông tin cần cập nhật.' },
  );

export const createAssignmentBodySchema = z.object({
  exam_id: z.string().trim().min(1, 'Vui lòng chọn đề thi để giao.').max(100),
  title: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine((v) => v === undefined || (v.length >= 3 && v.length <= 200), {
      message: 'Tiêu đề bài tập phải từ 3 đến 200 ký tự.',
    }),
  instructions: z
    .string()
    .trim()
    .max(1000, 'Hướng dẫn làm bài không vượt quá 1.000 ký tự.')
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  due_at: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || isValidIsoDateTime(v), {
      message: 'Hạn nộp bài (due_at) phải là ngày giờ ISO hợp lệ.',
    })
    .transform((v) => (v === null ? null : new Date(v))),
});

export const updateFeedbackBodySchema = z.object({
  feedback: z
    .string()
    .trim()
    .max(1000, 'Nhận xét của giáo viên không vượt quá 1.000 ký tự.')
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const joinClassBodySchema = z.object({
  join_code: z
    .string()
    .trim()
    .min(4, 'Mã lớp học phải từ 4 đến 12 ký tự.')
    .max(12, 'Mã lớp học phải từ 4 đến 12 ký tự.')
    .transform((v) => v.toUpperCase()),
});

export type ArchivedFilter = z.infer<typeof archivedFilterSchema>;
export type CreateClassBody = z.infer<typeof createClassBodySchema>;
export type UpdateClassBody = z.infer<typeof updateClassBodySchema>;
export type CreateAssignmentBody = z.infer<typeof createAssignmentBodySchema>;
export type UpdateFeedbackBody = z.infer<typeof updateFeedbackBodySchema>;
export type JoinClassBody = z.infer<typeof joinClassBodySchema>;
