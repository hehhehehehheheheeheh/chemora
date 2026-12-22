import { z } from 'zod';

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;

export const RESERVED_STUDENT_USERNAMES = new Set(['admin']);

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export const usernameSchema = z
  .string()
  .transform((val) => normalizeUsername(val))
  .refine((val) => val.length >= 3 && val.length <= 30, {
    message: 'Tên đăng nhập cần từ 3 đến 30 ký tự.',
  })
  .refine((val) => USERNAME_REGEX.test(val), {
    message:
      'Tên đăng nhập chỉ gồm chữ cái không dấu, số, dấu chấm (.), gạch dưới (_) hoặc gạch ngang (-) và phải bắt đầu bằng chữ hoặc số.',
  });

export const studentUsernameSchema = usernameSchema.refine(
  (val) => !RESERVED_STUDENT_USERNAMES.has(val),
  {
    message: 'Tên đăng nhập này không khả dụng cho tài khoản học sinh.',
  },
);
