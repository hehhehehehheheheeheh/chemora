import { z } from 'zod';

export const staffPasswordSchema = z.string().min(12).max(200).refine(
  (value) => value.trim().length >= 12,
  'Mật khẩu cần ít nhất 12 ký tự không tính khoảng trắng ở hai đầu.',
);

export const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(200),
  new_password: staffPasswordSchema,
}).strict();
