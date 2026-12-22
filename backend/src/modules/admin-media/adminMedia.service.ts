import crypto from 'node:crypto';
import path from 'node:path';
import { createR2PresignedPutUrl } from './adminMedia.repository.js';
import { MIME_EXTENSION_MAP, type PresignMediaBody } from './adminMedia.schema.js';

const PRESIGN_EXPIRES_IN_SECONDS = 300;

function sanitizeBaseName(rawFilename: string): string {
  const stripped = path.basename(rawFilename);
  const withoutExt = stripped.replace(/\.[^.]+$/, '');
  const normalized = withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);

  return normalized.length > 0 ? normalized : 'media-file';
}

export interface PresignMediaResult {
  upload_url: string;
  public_url: string;
  object_key: string;
  expires_in_seconds: number;
}

export async function generateMediaPresignUrl(
  input: PresignMediaBody,
): Promise<PresignMediaResult> {
  const safeBaseName = sanitizeBaseName(input.filename);
  const ext = MIME_EXTENSION_MAP[input.content_type];
  const uniqueId = crypto.randomUUID();
  const objectKey = `${input.folder}/${uniqueId}-${safeBaseName}${ext}`;

  const { uploadUrl, publicUrl } = await createR2PresignedPutUrl({
    objectKey,
    contentType: input.content_type,
    contentLength: input.size_bytes,
    expiresInSeconds: PRESIGN_EXPIRES_IN_SECONDS,
  });

  return {
    upload_url: uploadUrl,
    public_url: publicUrl,
    object_key: objectKey,
    expires_in_seconds: PRESIGN_EXPIRES_IN_SECONDS,
  };
}
