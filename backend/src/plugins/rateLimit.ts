import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export async function registerRateLimit(app: FastifyInstance): Promise<void> {
  await app.register(rateLimit, {
    global: true,
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW_MS,
    errorResponseBuilder: (_request, context) =>
      new AppError(
        context.statusCode || 429,
        'RATE_LIMITED',
        'Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau.',
      ),
  });
}
