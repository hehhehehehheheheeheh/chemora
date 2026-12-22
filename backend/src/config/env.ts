import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { usernameSchema } from '../utils/username.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env when present (no-op in environments injecting vars directly)
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const ROOT_DIR = path.resolve(__dirname, '../../..');
export const DATA_DIR = path.resolve(ROOT_DIR, 'data');

const emptyToUndefined = (val: unknown) => {
  if (typeof val === 'string' && val.trim() === '') return undefined;
  return val;
};

const strictEnvBoolean = (defaultValue: boolean) =>
  z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === '') return defaultValue;
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') {
        const normalized = val.trim().toLowerCase();
        if (normalized === 'true') return true;
        if (normalized === 'false') return false;
      }
      return val;
    },
    z.boolean({ message: 'Giá trị boolean chỉ chấp nhận "true" hoặc "false".' }),
  );

const trustProxySchema = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return false;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const lower = trimmed.toLowerCase();
    if (lower === 'false') return false;
    if (lower === 'true') return true;
    const items = trimmed
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return items.length === 1 ? items[0] : items;
  }
  return false;
}, z.union([z.boolean(), z.string(), z.array(z.string())]));

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.string().min(1).default('0.0.0.0'),
    TRUST_PROXY: trustProxySchema.default(false),

    DB_PATH: z.string().min(1, 'DB_PATH là bắt buộc.').default('data/chemora.db'),

    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((raw) =>
        raw
          .split(',')
          .map((origin) => origin.trim())
          .filter((origin) => origin.length > 0),
      ),

    SESSION_COOKIE_NAME: z.string().min(1).default('chemora_admin_session'),
    STUDENT_SESSION_COOKIE_NAME: z.string().min(1).default('chemora_student_session'),
    SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),
    STUDENT_SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
    COOKIE_SECURE: strictEnvBoolean(false),
    COOKIE_DOMAIN: z.preprocess(emptyToUndefined, z.string().min(1).optional()),

    RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(120),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
    LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),

    R2_ACCOUNT_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_ACCESS_KEY_ID: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_SECRET_ACCESS_KEY: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_BUCKET_NAME: z.preprocess(emptyToUndefined, z.string().min(1).optional()),
    R2_PUBLIC_BASE_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),

    SEED_ADMIN_USERNAME: z.preprocess(emptyToUndefined, usernameSchema.optional()),
    SEED_ADMIN_EMAIL: z.preprocess(emptyToUndefined, z.string().email().optional()),
    SEED_ADMIN_PASSWORD: z.preprocess(emptyToUndefined, z.string().min(12).max(200).optional()),
    SEED_ADMIN_NAME: z.preprocess(emptyToUndefined, z.string().min(2).max(120).optional()),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'Môi trường production bắt buộc COOKIE_SECURE=true.',
      });
    }
    if (data.SESSION_COOKIE_NAME === data.STUDENT_SESSION_COOKIE_NAME) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['STUDENT_SESSION_COOKIE_NAME'],
        message: 'Tên cookie học sinh phải khác tên cookie quản trị giáo viên.',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Cấu hình biến môi trường (.env) không hợp lệ:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;

export function resolveDbPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (trimmed === ':memory:') return ':memory:';
  if (path.isAbsolute(trimmed)) return trimmed;
  return path.resolve(ROOT_DIR, trimmed);
}

export const DB_FILE_PATH = resolveDbPath(env.DB_PATH);

export function isR2Configured(): boolean {
  return Boolean(
    env.R2_ACCOUNT_ID &&
      env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_BUCKET_NAME &&
      env.R2_PUBLIC_BASE_URL,
  );
}
