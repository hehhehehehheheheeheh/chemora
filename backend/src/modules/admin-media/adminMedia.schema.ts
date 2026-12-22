import { z } from 'zod';

export const ALLOWED_MEDIA_FOLDERS = [
  'mindmaps',
  'lessons',
  'questions',
  'videos',
  'banners',
] as const;

export const ALLOWED_MEDIA_MIME_TYPES = [
  'image/png',
  'image/webp',
  'image/svg+xml',
  'application/pdf',
  'video/mp4',
] as const;

export type MediaMimeType = (typeof ALLOWED_MEDIA_MIME_TYPES)[number];
export type MediaFolder = (typeof ALLOWED_MEDIA_FOLDERS)[number];

export const MIME_MAX_BYTES: Record<MediaMimeType, number> = {
  'image/png': 10 * 1024 * 1024,
  'image/webp': 10 * 1024 * 1024,
  'image/svg+xml': 10 * 1024 * 1024,
  'application/pdf': 25 * 1024 * 1024,
  'video/mp4': 200 * 1024 * 1024,
};

export const MIME_EXTENSION_MAP: Record<MediaMimeType, string> = {
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'application/pdf': '.pdf',
  'video/mp4': '.mp4',
};

export const presignMediaBodySchema = z
  .object({
    filename: z.string().trim().min(1, 'Tên file không được để trống.').max(180),
    content_type: z.enum(ALLOWED_MEDIA_MIME_TYPES),
    folder: z.enum(ALLOWED_MEDIA_FOLDERS),
    size_bytes: z.number().int().positive('Kích thước file phải lớn hơn 0.'),
  })
  .superRefine((data, ctx) => {
    const maxBytes = MIME_MAX_BYTES[data.content_type];
    if (data.size_bytes > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['size_bytes'],
        message: `File ${data.content_type} vượt quá giới hạn tối đa ${maxMb} MB.`,
      });
    }
  });

export type PresignMediaBody = z.infer<typeof presignMediaBodySchema>;
