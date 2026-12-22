import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import { handleGetStudentInsights } from './studentInsights.controller.js';

export async function studentInsightsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/insights', { preHandler: [authenticateStudent] }, handleGetStudentInsights);
}
