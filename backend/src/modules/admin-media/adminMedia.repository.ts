import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env, isR2Configured } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';

let cachedClient: S3Client | null = null;

function getR2Client(): S3Client {
  if (!isR2Configured()) {
    throw new AppError(
      503,
      'R2_NOT_CONFIGURED',
      'Lưu trữ Cloudflare R2 chưa được cấu hình đầy đủ trên máy chủ.',
    );
  }

  if (!cachedClient) {
    cachedClient = new S3Client({
      region: 'auto',
      endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID!,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY!,
      },
      // Avoid embedding an empty-body CRC32 checksum into browser PUT presigned URLs
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  return cachedClient;
}

export async function createR2PresignedPutUrl(input: {
  objectKey: string;
  contentType: string;
  contentLength: number;
  expiresInSeconds: number;
}): Promise<{ uploadUrl: string; publicUrl: string }> {
  const client = getR2Client();
  const bucket = env.R2_BUCKET_NAME!;
  const publicBase = env.R2_PUBLIC_BASE_URL!.replace(/\/+$/, '');

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: input.objectKey,
    ContentType: input.contentType,
    ContentLength: input.contentLength,
  });

  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: input.expiresInSeconds,
    signableHeaders: new Set(['content-type', 'content-length']),
  });

  return {
    uploadUrl,
    publicUrl: `${publicBase}/${input.objectKey}`,
  };
}
