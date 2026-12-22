import cors from '@fastify/cors';
import type { FastifyInstance } from 'fastify';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export async function registerCors(app: FastifyInstance): Promise<void> {
  const allowedOrigins = new Set(env.CORS_ORIGINS);

  await app.register(cors, {
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl requests without Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(403, 'FORBIDDEN', 'Origin không được phép truy cập API.'), false);
    },
  });
}
