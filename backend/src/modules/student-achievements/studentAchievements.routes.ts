import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import { handleGetStudentAchievements } from './studentAchievements.controller.js';

export async function studentAchievementsRoutes(app: FastifyInstance): Promise<void> {
  app.get('/achievements', { preHandler: [authenticateStudent] }, handleGetStudentAchievements);
}
