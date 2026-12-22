import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import Fastify, { type FastifyInstance } from 'fastify';
import { env } from './config/env.js';
import { adminAuthRoutes } from './modules/admin-auth/adminAuth.routes.js';
import { adminCmsRoutes } from './modules/admin-cms/adminCms.routes.js';
import { adminExamsRoutes } from './modules/admin-exams/adminExams.routes.js';
import { adminUsersRoutes } from './modules/admin-users/adminUsers.routes.js';
import { adminMediaRoutes } from './modules/admin-media/adminMedia.routes.js';
import { unifiedLoginRoutes } from './modules/auth/login.routes.js';
import { adminClassesRoutes, studentClassesRoutes } from './modules/classes/classes.routes.js';
import { adminGameRoomsRoutes, studentGameRoomsRoutes } from './modules/game-rooms/gameRooms.routes.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { adminMaterialsRoutes, studentMaterialsRoutes } from './modules/materials/materials.routes.js';
import { ownerRoutes } from './modules/owner/owner.routes.js';
import { questionBankRoutes } from './modules/question-bank/questionBank.routes.js';
import { studentAchievementsRoutes } from './modules/student-achievements/studentAchievements.routes.js';
import { studentAuthRoutes } from './modules/student-auth/studentAuth.routes.js';
import { studentBookmarksRoutes } from './modules/student-bookmarks/studentBookmarks.routes.js';
import { studentExamsRoutes } from './modules/student-exams/studentExams.routes.js';
import { studentInsightsRoutes } from './modules/student-insights/studentInsights.routes.js';
import { studentLabRoutes } from './modules/student-lab/studentLab.routes.js';
import { studentLearningRoutes } from './modules/student-learning/studentLearning.routes.js';
import { studentMistakesRoutes } from './modules/student-mistakes/studentMistakes.routes.js';
import { studentTutorRoutes } from './modules/student-tutor/studentTutor.routes.js';
import { registerCors } from './plugins/cors.js';
import { registerErrorHandlers } from './plugins/errorHandler.js';
import { registerRateLimit } from './plugins/rateLimit.js';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV !== 'test',
    trustProxy: env.TRUST_PROXY,
    bodyLimit: 1024 * 1024, // 1 MB JSON payload limit
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cookie);
  await registerCors(app);
  await registerRateLimit(app);
  registerErrorHandlers(app);

  // Single shared IP rate-limit bucket across unified /auth/login and legacy /admin/auth/login
  const sharedLoginLimit = app.rateLimit({
    max: env.LOGIN_RATE_LIMIT_MAX,
    timeWindow: env.LOGIN_RATE_LIMIT_WINDOW_MS,
  });

  // Public minimal endpoints (health only — no curriculum/exams/answers)
  await app.register(healthRoutes, { prefix: '/api/v1/public' });

  // Unified login + student authentication endpoints
  await app.register(
    async (authApp) => {
      await authApp.register(unifiedLoginRoutes, { sharedLoginLimit });
      await authApp.register(studentAuthRoutes);
    },
    { prefix: '/api/v1/auth' },
  );

  // Protected Student LMS endpoints (mandatory student session; never leaks answers pre-submission)
  await app.register(
    async (studentApp) => {
      await studentApp.register(studentLearningRoutes);
      await studentApp.register(studentMaterialsRoutes);
      await studentApp.register(studentExamsRoutes);
      await studentApp.register(studentInsightsRoutes);
      await studentApp.register(studentLabRoutes);
      await studentApp.register(studentMistakesRoutes);
      await studentApp.register(studentBookmarksRoutes);
      await studentApp.register(studentClassesRoutes);
      await studentApp.register(studentGameRoomsRoutes);
      await studentApp.register(studentAchievementsRoutes);
      await studentApp.register(studentTutorRoutes);
    },
    { prefix: '/api/v1/student' },
  );

  // Protected Owner System endpoints (owner-only RBAC)
  await app.register(ownerRoutes, { prefix: '/api/v1/owner' });

  // Protected Teacher/Admin endpoints (separate admin HttpOnly cookie + RBAC)
  await app.register(
    async (adminApp) => {
      await adminApp.register(adminAuthRoutes, { sharedLoginLimit });
      await adminApp.register(adminUsersRoutes);
      await adminApp.register(adminCmsRoutes);
      await adminApp.register(adminMaterialsRoutes);
      await adminApp.register(adminExamsRoutes);
      await adminApp.register(questionBankRoutes);
      await adminApp.register(adminClassesRoutes);
      await adminApp.register(adminGameRoomsRoutes);
      await adminApp.register(adminMediaRoutes);
    },
    { prefix: '/api/v1/admin' },
  );

  return app;
}
