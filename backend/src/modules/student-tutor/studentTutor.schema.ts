import { z } from 'zod';

export const queryStudentTutorBodySchema = z.object({
  query: z
    .string({
      required_error: 'Vui lòng nhập từ khóa cần tra cứu.',
      invalid_type_error: 'Từ khóa tra cứu phải là chuỗi ký tự.',
    })
    .trim()
    .min(2, 'Từ khóa tra cứu cần có ít nhất 2 ký tự.')
    .max(300, 'Từ khóa tra cứu không được vượt quá 300 ký tự.'),
  grade: z
    .union([z.literal(10), z.literal(11), z.literal(12)], {
      errorMap: () => ({ message: 'Khối lớp lọc phải là 10, 11 hoặc 12.' }),
    })
    .nullable()
    .optional(),
});

export type QueryStudentTutorBody = z.infer<typeof queryStudentTutorBodySchema>;
