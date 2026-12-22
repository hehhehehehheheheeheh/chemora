import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import { handleQueryStudentTutor } from './studentTutor.controller.js';

export async function studentTutorRoutes(app: FastifyInstance): Promise<void> {
  app.post('/tutor', { preHandler: [authenticateStudent] }, handleQueryStudentTutor);
}
