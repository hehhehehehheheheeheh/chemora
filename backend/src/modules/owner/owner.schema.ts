import { z } from 'zod';
import { usernameSchema } from '../../utils/username.js';
import { staffPasswordSchema } from '../admin-auth/adminAuth.schema.js';

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});

export const entityIdParamSchema = z.object({
  id: z.string().trim().min(1).max(100),
});

export const statusToggleBodySchema = z
  .object({
    is_active: z.boolean(),
  })
  .strict();

export const createAdminBodySchema = z
  .object({
    full_name: z.string().trim().min(2, 'Họ tên cần ít nhất 2 ký tự.').max(120),
    username: usernameSchema.refine((name) => name !== 'admin', 'Tên đăng nhập này được dành riêng.'),
    email: z.string().trim().toLowerCase().email('Email không hợp lệ.').max(255),
    password: staffPasswordSchema,
    role: z.literal('admin').optional(),
    is_active: z.boolean().default(true),
  })
  .strict();

export const assignLegacyContentBodySchema = z
  .object({
    kind: z.enum(['chapter', 'exam']),
    id: z.string().trim().min(1).max(100),
    instructor_id: z.string().trim().min(1).max(100),
  })
  .strict();

export const ownerSettingsPatchSchema = z
  .object({
    allow_student_registration: z.boolean(),
  })
  .strict();

export type CreateAdminBody = z.infer<typeof createAdminBodySchema>;
export type AssignLegacyContentBody = z.infer<typeof assignLegacyContentBodySchema>;
export type OwnerSettingsPatchBody = z.infer<typeof ownerSettingsPatchSchema>;
