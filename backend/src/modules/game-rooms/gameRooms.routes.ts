import type { FastifyInstance } from 'fastify';
import { authenticateAdmin, requireRoles } from '../../plugins/auth.js';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleCreateHostRoom,
  handleFinishHostRoom,
  handleGetHostRoomState,
  handleGetStudentRoomState,
  handleJoinStudentRoom,
  handleListHostRoomSources,
  handleListHostRooms,
  handleListStudentRooms,
  handleNextHostRoomQuestion,
  handleStartHostRoom,
  handleSubmitStudentRoomAnswer,
} from './gameRooms.controller.js';

export async function adminGameRoomsRoutes(app: FastifyInstance): Promise<void> {
  const adminOnly = [authenticateAdmin, requireRoles(['admin'])];

  app.get('/rooms/sources', { preHandler: adminOnly }, handleListHostRoomSources);
  app.get('/rooms', { preHandler: adminOnly }, handleListHostRooms);
  app.post('/rooms', { preHandler: adminOnly }, handleCreateHostRoom);
  app.get('/rooms/:id', { preHandler: adminOnly }, handleGetHostRoomState);
  app.post('/rooms/:id/start', { preHandler: adminOnly }, handleStartHostRoom);
  app.post('/rooms/:id/next', { preHandler: adminOnly }, handleNextHostRoomQuestion);
  app.post('/rooms/:id/finish', { preHandler: adminOnly }, handleFinishHostRoom);
}

export async function studentGameRoomsRoutes(app: FastifyInstance): Promise<void> {
  const studentOnly = [authenticateStudent];

  app.get('/rooms', { preHandler: studentOnly }, handleListStudentRooms);
  app.post('/rooms/join', { preHandler: studentOnly }, handleJoinStudentRoom);
  app.get('/rooms/:id', { preHandler: studentOnly }, handleGetStudentRoomState);
  app.post('/rooms/:id/answers', { preHandler: studentOnly }, handleSubmitStudentRoomAnswer);
}
