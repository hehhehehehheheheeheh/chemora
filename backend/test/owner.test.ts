import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '20';
process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';
process.env.SESSION_COOKIE_NAME = 'chemora_admin_session';
process.env.STUDENT_SESSION_COOKIE_NAME = 'chemora_student_session';

interface CookieEntry {
  name: string;
  value: string;
}

let app: FastifyInstance;
let closeDbFn: () => Promise<void>;
let ownerCookie = '';
let adminACookie = '';
let studentCookie = '';
let adminAId = '';
let secondOwnerId = '';
let lockedEditorId = '';
let studentId = '';
let legacyChapterId = '';
let legacyLessonId = '';
let legacyExamId = '';
let legacyQuestionId = '';

async function loginCookie(identifier: string, password: string, cookieName: string, ip: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: ip,
    payload: { identifier, password },
  });
  assert.equal(res.statusCode, 200);
  const c = (res.cookies as CookieEntry[]).find((x) => x.name === cookieName);
  assert.ok(c?.value);
  return `${c.name}=${c.value}`;
}

before(async () => {
  const [
    { buildApp },
    { db, closeDb },
    { chapters, examQuestions, exams, lessons, questions, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  const [ownerRow] = await db
    .insert(teachers)
    .values({
      email: 'owner@test.local',
      username: 'owner_main',
      passwordHash: await hashPassword('OwnerPass#2026'),
      fullName: 'Chủ hệ thống',
      role: 'owner',
      isActive: true,
    })
    .returning({ id: teachers.id });
  assert.ok(ownerRow);

  const [secondOwner] = await db
    .insert(teachers)
    .values({
      email: 'owner2@test.local',
      username: 'owner_backup',
      passwordHash: await hashPassword('OwnerBackupPass#2026'),
      fullName: 'Chủ hệ thống phụ',
      role: 'owner',
      isActive: true,
    })
    .returning({ id: teachers.id });
  secondOwnerId = secondOwner!.id;

  const [adminA] = await db
    .insert(teachers)
    .values({
      email: 'admin-a@test.local',
      username: 'admin_a',
      passwordHash: await hashPassword('AdminAPass#2026'),
      fullName: 'Cô Lan Hóa học',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminAId = adminA!.id;

  const [lockedEditor] = await db
    .insert(teachers)
    .values({
      email: 'old-editor@test.local',
      username: 'old_editor',
      passwordHash: await hashPassword('OldEditorPass#2026'),
      fullName: 'Cựu Biên tập viên',
      role: 'admin',
      isActive: false,
      pendingReview: true,
    })
    .returning({ id: teachers.id });
  lockedEditorId = lockedEditor!.id;

  const [stu] = await db
    .insert(students)
    .values({
      email: 'stu1@test.local',
      username: 'stu_one',
      passwordHash: await hashPassword('StudentOnePass#2026'),
      fullName: 'Nguyễn Minh',
      gradeId: 10,
      isActive: true,
    })
    .returning({ id: students.id });
  studentId = stu!.id;

  const [ch] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: null,
      orderIndex: 1,
      symbol: 'O',
      title: 'Chương cũ chưa phân công',
      slug: 'chuong-cu-chua-phan-cong',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  legacyChapterId = ch!.id;

  const [ls] = await db
    .insert(lessons)
    .values({
      chapterId: legacyChapterId,
      instructorId: null,
      orderIndex: 1,
      title: 'Bài học cũ',
      slug: 'bai-hoc-cu',
      contentMd: 'Nội dung cũ',
      isPublished: true,
    })
    .returning({ id: lessons.id });
  legacyLessonId = ls!.id;

  const [ex] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      chapterId: legacyChapterId,
      instructorId: null,
      category: 'practice',
      title: 'Đề cũ chưa có chủ',
      durationMinutes: 15,
      totalPoints: 10,
      isPublished: true,
    })
    .returning({ id: exams.id });
  legacyExamId = ex!.id;

  const [q] = await db
    .insert(questions)
    .values({
      gradeId: 10,
      chapterId: legacyChapterId,
      instructorId: null,
      type: 'mcq',
      difficulty: 'easy',
      contentJson: { prompt_md: 'Câu cũ', options: [{ id: 'A', text_md: '1' }, { id: 'B', text_md: '2' }] },
      answerKeyJson: { correct_option: 'A' },
    })
    .returning({ id: questions.id });
  legacyQuestionId = q!.id;

  await db.insert(examQuestions).values({
    examId: legacyExamId,
    questionId: legacyQuestionId,
    orderIndex: 1,
    points: 10,
  });

  app = await buildApp();
  await app.ready();

  ownerCookie = await loginCookie('owner_main', 'OwnerPass#2026', 'chemora_admin_session', '10.9.0.1');
  adminACookie = await loginCookie('admin_a', 'AdminAPass#2026', 'chemora_admin_session', '10.9.0.2');
  studentCookie = await loginCookie('stu_one', 'StudentOnePass#2026', 'chemora_student_session', '10.9.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('owner overview, pending-review approval, student lock/revocation, legacy assignment, registration toggle, and audit logs', async () => {
  // Admin cannot access /api/v1/owner/*
  for (const url of ['/api/v1/owner/overview', '/api/v1/owner/students', '/api/v1/owner/assignments', '/api/v1/owner/settings', '/api/v1/owner/audit-logs']) {
    assert.equal((await app.inject({ method: 'GET', url, headers: { cookie: adminACookie } })).statusCode, 403);
  }

  // Owner overview shows accurate counts
  const ovRes = await app.inject({ method: 'GET', url: '/api/v1/owner/overview', headers: { cookie: ownerCookie } });
  assert.equal(ovRes.statusCode, 200);
  const ov = ovRes.json().data;
  assert.equal(ov.stats.active_admins, 1);
  assert.equal(ov.stats.locked_admins, 1);
  assert.equal(ov.stats.pending_review_admins, 1);
  assert.equal(ov.stats.active_students, 1);
  assert.equal(ov.stats.unassigned_chapters, 1);
  assert.equal(ov.stats.unassigned_exams, 1);
  assert.equal(ov.health.schema_ready, true);

  // Owner cannot access teacher-only endpoints (strict Owner vs Admin boundary)
  for (const url of ['/api/v1/admin/overview', '/api/v1/admin/materials', '/api/v1/admin/exams', '/api/v1/admin/rooms']) {
    assert.equal((await app.inject({ method: 'GET', url, headers: { cookie: ownerCookie } })).statusCode, 403);
  }

  // Owner cannot lock/modify another Owner account via /owner/users/:id/status
  const lockSecondOwner = await app.inject({
    method: 'PATCH',
    url: `/api/v1/owner/users/${secondOwnerId}/status`,
    headers: { cookie: ownerCookie },
    payload: { is_active: false },
  });
  assert.equal(lockSecondOwner.statusCode, 404);

  // Pending/locked former editor cannot be assigned legacy content before approval
  const assignToLocked = await app.inject({
    method: 'POST',
    url: '/api/v1/owner/assignments',
    headers: { cookie: ownerCookie },
    payload: { kind: 'chapter', id: legacyChapterId, instructor_id: lockedEditorId },
  });
  assert.equal(assignToLocked.statusCode, 400);

  // Activating former editor clears pending_review
  const approveRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/owner/users/${lockedEditorId}/status`,
    headers: { cookie: ownerCookie },
    payload: { is_active: true },
  });
  assert.equal(approveRes.statusCode, 200);
  assert.equal(approveRes.json().data.is_active, true);
  assert.equal(approveRes.json().data.pending_review, false);

  // Owner locks student -> revokes active student session immediately
  const studentsList = await app.inject({ method: 'GET', url: '/api/v1/owner/students', headers: { cookie: ownerCookie } });
  assert.equal(studentsList.statusCode, 200);
  assert.equal(studentsList.json().data.students.length, 1);

  const lockStu = await app.inject({
    method: 'PATCH',
    url: `/api/v1/owner/students/${studentId}/status`,
    headers: { cookie: ownerCookie },
    payload: { is_active: false },
  });
  assert.equal(lockStu.statusCode, 200);
  assert.equal(lockStu.json().data.is_active, false);
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/auth/me', headers: { cookie: studentCookie } })).statusCode, 401);

  // Legacy content assignment: chapter + child lessons, exam, and conflict on second assign
  const assignList = await app.inject({ method: 'GET', url: '/api/v1/owner/assignments', headers: { cookie: ownerCookie } });
  assert.equal(assignList.statusCode, 200);
  assert.equal(assignList.json().data.chapters[0].unassigned_lesson_count, 1);
  assert.equal(assignList.json().data.exams.length, 1);

  const assignCh = await app.inject({
    method: 'POST',
    url: '/api/v1/owner/assignments',
    headers: { cookie: ownerCookie },
    payload: { kind: 'chapter', id: legacyChapterId, instructor_id: adminAId },
  });
  assert.equal(assignCh.statusCode, 200);
  assert.equal(assignCh.json().data.assigned_lessons, 1);

  // Stale re-assignment must return 409 CONFLICT
  const staleAssign = await app.inject({
    method: 'POST',
    url: '/api/v1/owner/assignments',
    headers: { cookie: ownerCookie },
    payload: { kind: 'chapter', id: legacyChapterId, instructor_id: adminAId },
  });
  assert.equal(staleAssign.statusCode, 409);

  // Assign legacy exam
  const assignEx = await app.inject({
    method: 'POST',
    url: '/api/v1/owner/assignments',
    headers: { cookie: ownerCookie },
    payload: { kind: 'exam', id: legacyExamId, instructor_id: adminAId },
  });
  assert.equal(assignEx.statusCode, 200);

  // Verify DB updated child lesson and linked legacy exam question too
  const { db } = await import('../src/db/index.js');
  const { lessons, questions } = await import('../src/db/schema.js');
  const { eq } = await import('drizzle-orm');
  const assignedLesson = db.select({ instructorId: lessons.instructorId }).from(lessons).where(eq(lessons.id, legacyLessonId)).get();
  assert.equal(assignedLesson?.instructorId, adminAId);
  const assignedQuestion = db.select({ instructorId: questions.instructorId }).from(questions).where(eq(questions.id, legacyQuestionId)).get();
  assert.equal(assignedQuestion?.instructorId, adminAId);

  // Disable student registration via Owner settings and verify enforcement on /auth/register
  const disableReg = await app.inject({
    method: 'PATCH',
    url: '/api/v1/owner/settings',
    headers: { cookie: ownerCookie },
    payload: { allow_student_registration: false },
  });
  assert.equal(disableReg.statusCode, 200);
  assert.equal(disableReg.json().data.allow_student_registration, false);

  const pubStatus = await app.inject({ method: 'GET', url: '/api/v1/public/registration-status' });
  assert.equal(pubStatus.statusCode, 200);
  assert.equal(pubStatus.json().data.allow_student_registration, false);

  const blockedReg = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.9.0.10',
    payload: {
      username: 'blocked_student',
      email: 'blocked-student@test.local',
      password: 'ValidPassword#2026',
      full_name: 'Học sinh bị chặn',
      grade_id: 10,
    },
  });
  assert.equal(blockedReg.statusCode, 403);

  // Audit logs recorded all Owner actions
  const auditRes = await app.inject({ method: 'GET', url: '/api/v1/owner/audit-logs', headers: { cookie: ownerCookie } });
  assert.equal(auditRes.statusCode, 200);
  const actions = auditRes.json().data.logs.map((l: { action: string }) => l.action);
  assert.ok(actions.includes('admin.activated'));
  assert.ok(actions.includes('student.deactivated'));
  assert.ok(actions.includes('legacy.chapter_assigned'));
  assert.ok(actions.includes('legacy.exam_assigned'));
  assert.ok(actions.includes('settings.updated'));
});
