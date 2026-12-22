import { z } from 'zod';
import { usernameSchema } from '../../utils/username.js';

const emailIdentifierSchema = z.string().trim().toLowerCase().email('Email không hợp lệ.').max(255);

const loginIdentifierSchema = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập tên đăng nhập hoặc email.')
  .max(255)
  .transform((val) => val.toLowerCase())
  .superRefine((val, ctx) => {
    const check = val.includes('@')
      ? emailIdentifierSchema.safeParse(val)
      : usernameSchema.safeParse(val);

    if (!check.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Tên đăng nhập hoặc email không hợp lệ.',
      });
    }
  });

const rawLoginBodySchema = z
  .object({
    identifier: z.string().optional(),
    email: z.string().optional(),
    username: z.string().optional(),
    password: z.string().min(1, 'Vui lòng nhập mật khẩu.').max(200),
  })
  .superRefine((data, ctx) => {
    const provided = [
      data.identifier !== undefined && data.identifier.trim() !== '' ? 'identifier' : null,
      data.email !== undefined && data.email.trim() !== '' ? 'email' : null,
      data.username !== undefined && data.username.trim() !== '' ? 'username' : null,
    ].filter((k): k is string => k !== null);

    if (provided.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: 'Vui lòng nhập tên đăng nhập hoặc email.',
      });
      return;
    }

    if (provided.length > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: 'Chỉ gửi một trường định danh (identifier, email hoặc username).',
      });
      return;
    }

    if (data.email !== undefined && data.email.trim() !== '') {
      const res = emailIdentifierSchema.safeParse(data.email);
      if (!res.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['email'],
          message: res.error.issues[0]?.message ?? 'Email không hợp lệ.',
        });
      }
      return;
    }

    if (data.username !== undefined && data.username.trim() !== '') {
      const res = usernameSchema.safeParse(data.username);
      if (!res.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['username'],
          message: res.error.issues[0]?.message ?? 'Tên đăng nhập không hợp lệ.',
        });
      }
      return;
    }

    const res = loginIdentifierSchema.safeParse(data.identifier);
    if (!res.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['identifier'],
        message: res.error.issues[0]?.message ?? 'Tên đăng nhập hoặc email không hợp lệ.',
      });
    }
  });

export const loginBodySchema = rawLoginBodySchema.transform((data) => {
  const raw =
    data.identifier?.trim() || data.email?.trim() || data.username?.trim() || '';
  return {
    identifier: raw.toLowerCase(),
    password: data.password,
  };
});

export type LoginBody = z.infer<typeof loginBodySchema>;
