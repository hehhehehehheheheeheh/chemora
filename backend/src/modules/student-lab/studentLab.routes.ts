import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleCreateStudentLabResult,
  handleDeleteStudentLabResult,
  handleListStudentLabResults,
} from './studentLab.controller.js';

export async function studentLabRoutes(app: FastifyInstance): Promise<void> {
  app.get('/lab-results', { preHandler: [authenticateStudent] }, handleListStudentLabResults);
  app.post('/lab-results', { preHandler: [authenticateStudent] }, handleCreateStudentLabResult);
  app.delete(
    '/lab-results/:id',
    { preHandler: [authenticateStudent] },
    handleDeleteStudentLabResult,
  );
}
