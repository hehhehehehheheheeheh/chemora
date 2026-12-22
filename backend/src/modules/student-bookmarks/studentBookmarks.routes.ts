import type { FastifyInstance } from 'fastify';
import { authenticateStudent } from '../../plugins/studentAuth.js';
import {
  handleListStudentBookmarks,
  handleRemoveStudentBookmark,
  handleSaveStudentBookmark,
} from './studentBookmarks.controller.js';

export async function studentBookmarksRoutes(app: FastifyInstance): Promise<void> {
  app.get('/bookmarks', { preHandler: [authenticateStudent] }, handleListStudentBookmarks);
  app.put(
    '/bookmarks/:kind/:resourceId',
    { preHandler: [authenticateStudent] },
    handleSaveStudentBookmark,
  );
  app.delete(
    '/bookmarks/:kind/:resourceId',
    { preHandler: [authenticateStudent] },
    handleRemoveStudentBookmark,
  );
}
