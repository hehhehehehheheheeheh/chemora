import { z } from 'zod';
import { studentUsernameSchema } from '../../utils/username.js';

export const ALLOWED_GRADES = [10, 11, 12] as const;

export const studentRegisterBodySchema = z.object({
  username: studentUsernameSchema,
  email: z.string().trim().email('Email không hợp lệ.').max(255),
  password: z
    .string()
    .min(8, 'Mật khẩu cần ít nhất 8 ký tự.')
    .max(200, 'Mật khẩu tối đa 200 ký tự.'),
  full_name: z
    .string()
    .trim()
    .min(2, 'Họ tên cần ít nhất 2 ký tự.')
    .max(120, 'Họ tên tối đa 120 ký tự.'),
  grade_id: z
    .number()
    .int()
    .refine((v) => v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    })
    .optional(),
  learning_goal: z.string().trim().max(200).optional(),
});

export const studentProfileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  grade_id: z
    .number()
    .int()
    .refine((v) => v === 10 || v === 11 || v === 12, {
      message: 'Khối lớp phải là 10, 11 hoặc 12.',
    })
    .optional(),
  learning_goal: z.string().trim().max(200).nullable().optional(),
});

export type StudentRegisterBody = z.infer<typeof studentRegisterBodySchema>;
export type StudentProfileUpdateBody = z.infer<typeof studentProfileUpdateSchema>;
