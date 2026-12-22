import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '60';
process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';
process.env.SESSION_COOKIE_NAME = 'chemora_admin_session';
process.env.STUDENT_SESSION_COOKIE_NAME = 'chemora_student_session';

interface CookieEntry {
  name: string;
  value: string;
}

let app: FastifyInstance;
let closeDbFn: () => Promise<void>;
let dbRef: typeof import('../src/db/index.js').db;
let examAttemptsTable: typeof import('../src/db/schema.js').examAttempts;

let ownerCookie = '';
let teacherACookie = '';
let teacherBCookie = '';
let student1Cookie = '';
let student2Cookie = '';
let student3Cookie = '';

let student1Id = '';
let student2Id = '';
let student3Id = '';

let teacherAPublishedPracticeExamId = '';
let teacherAPublishedTimedExamId = '';
let teacherADraftExamId = '';
let teacherBPublishedExamId = '';
let q1Id = '';
let q2Id = '';

let classAId = '';
let classAJoinCode = '';
let assignment1Id = '';
let assignmentLateId = '';
let student1Assignment1AttemptId = '';

async function loginCookie(identifier: string, password: string, cookieName: string, ip: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: ip,
    payload: { identifier, password },
  });
  assert.equal(res.statusCode, 200, `Login failed for ${identifier}: ${res.body}`);
  const c = (res.cookies as CookieEntry[]).find((x) => x.name === cookieName);
  assert.ok(c?.value);
  return `${c.name}=${c.value}`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

before(async () => {
  const [
    { buildApp },
    { db, closeDb },
    { examAttempts, examQuestions, exams, questions, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  dbRef = db;
  examAttemptsTable = examAttempts;
  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  await db.insert(teachers).values({
    email: 'owner@classes.test',
    username: 'owner_cls',
    passwordHash: await hashPassword('OwnerCls#2026'),
    fullName: 'Chủ hệ thống',
    role: 'owner',
    isActive: true,
  });

  const [teacherA] = await db
    .insert(teachers)
    .values({
      email: 'teacher-a@classes.test',
      username: 'teacher_cls_a',
      passwordHash: await hashPassword('TeacherACls#2026'),
      fullName: 'Cô Minh Thư',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  assert.ok(teacherA);

  const [teacherB] = await db
    .insert(teachers)
    .values({
      email: 'teacher-b@classes.test',
      username: 'teacher_cls_b',
      passwordHash: await hashPassword('TeacherBCls#2026'),
      fullName: 'Thầy Hoàng Nam',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  assert.ok(teacherB);

  const insertedStudents = await db
    .insert(students)
    .values([
      {
        email: 'stu1@classes.test',
        username: 'stu_cls_1',
        passwordHash: await hashPassword('Student1Cls#2026'),
        fullName: 'Nguyễn Minh An',
        gradeId: 10,
        isActive: true,
      },
      {
        email: 'stu2@classes.test',
        username: 'stu_cls_2',
        passwordHash: await hashPassword('Student2Cls#2026'),
        fullName: 'Trần Gia Bảo',
        gradeId: 10,
        isActive: true,
      },
      {
        email: 'stu3@classes.test',
        username: 'stu_cls_3',
        passwordHash: await hashPassword('Student3Cls#2026'),
        fullName: 'Lê Thu Trang',
        gradeId: 11,
        isActive: true,
      },
    ])
    .returning({ id: students.id, username: students.username });

  student1Id = insertedStudents.find((s) => s.username === 'stu_cls_1')!.id;
  student2Id = insertedStudents.find((s) => s.username === 'stu_cls_2')!.id;
  student3Id = insertedStudents.find((s) => s.username === 'stu_cls_3')!.id;

  const [q1] = await db
    .insert(questions)
    .values({
      gradeId: 10,
      instructorId: teacherA.id,
      type: 'mcq',
      difficulty: 'easy',
      contentJson: {
        prompt_md: 'Số hiệu nguyên tử của Oxi là bao nhiêu?',
        options: [
          { id: 'A', text_md: '6' },
          { id: 'B', text_md: '8' },
          { id: 'C', text_md: '12' },
          { id: 'D', text_md: '16' },
        ],
      },
      answerKeyJson: { correct_option: 'B' },
      explanationMd: 'Oxi ở ô số 8 trong bảng tuần hoàn.',
      isPublished: true,
    })
    .returning({ id: questions.id });
  assert.ok(q1);
  q1Id = q1.id;

  const [q2] = await db
    .insert(questions)
    .values({
      gradeId: 10,
      instructorId: teacherA.id,
      type: 'mcq',
      difficulty: 'medium',
      contentJson: {
        prompt_md: 'Công thức phân tử của axit sunfuric là gì?',
        options: [
          { id: 'A', text_md: 'HCl' },
          { id: 'B', text_md: 'HNO3' },
          { id: 'C', text_md: 'H2SO4' },
          { id: 'D', text_md: 'H3PO4' },
        ],
      },
      answerKeyJson: { correct_option: 'C' },
      explanationMd: 'Axit sunfuric có công thức H2SO4.',
      isPublished: true,
    })
    .returning({ id: questions.id });
  assert.ok(q2);
  q2Id = q2.id;

  const [qB] = await db
    .insert(questions)
    .values({
      gradeId: 11,
      instructorId: teacherB.id,
      type: 'mcq',
      difficulty: 'easy',
      contentJson: {
        prompt_md: 'Khí nitơ chiếm khoảng bao nhiêu phần trăm thể tích không khí?',
        options: [
          { id: 'A', text_md: '78%' },
          { id: 'B', text_md: '21%' },
        ],
      },
      answerKeyJson: { correct_option: 'A' },
      isPublished: true,
    })
    .returning({ id: questions.id });
  assert.ok(qB);

  const [exAPractice] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: teacherA.id,
      category: 'practice',
      title: 'Luyện tập Cấu tạo nguyên tử 10A1',
      durationMinutes: 15,
      totalPoints: 2,
      shuffleQuestions: false,
      isPublished: true,
    })
    .returning({ id: exams.id });
  assert.ok(exAPractice);
  teacherAPublishedPracticeExamId = exAPractice.id;

  await db.insert(examQuestions).values([
    { examId: exAPractice.id, questionId: q1.id, orderIndex: 1, points: 1 },
    { examId: exAPractice.id, questionId: q2.id, orderIndex: 2, points: 1 },
  ]);

  const [exATimed] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: teacherA.id,
      category: 'chapter_test',
      title: 'Kiểm tra 15 phút Chương 1',
      durationMinutes: 15,
      totalPoints: 2,
      shuffleQuestions: false,
      isPublished: true,
    })
    .returning({ id: exams.id });
  assert.ok(exATimed);
  teacherAPublishedTimedExamId = exATimed.id;

  await db.insert(examQuestions).values([
    { examId: exATimed.id, questionId: q1.id, orderIndex: 1, points: 1 },
    { examId: exATimed.id, questionId: q2.id, orderIndex: 2, points: 1 },
  ]);

  const [exADraft] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: teacherA.id,
      category: 'practice',
      title: 'Đề nháp chưa xuất bản',
      durationMinutes: 15,
      totalPoints: 1,
      shuffleQuestions: false,
      isPublished: false,
    })
    .returning({ id: exams.id });
  assert.ok(exADraft);
  teacherADraftExamId = exADraft.id;

  await db.insert(examQuestions).values([
    { examId: exADraft.id, questionId: q1.id, orderIndex: 1, points: 1 },
  ]);

  const [exBPublished] = await db
    .insert(exams)
    .values({
      gradeId: 11,
      instructorId: teacherB.id,
      category: 'practice',
      title: 'Đề Hóa 11 của Thầy Nam',
      durationMinutes: 15,
      totalPoints: 1,
      shuffleQuestions: false,
      isPublished: true,
    })
    .returning({ id: exams.id });
  assert.ok(exBPublished);
  teacherBPublishedExamId = exBPublished.id;

  await db.insert(examQuestions).values([
    { examId: exBPublished.id, questionId: qB.id, orderIndex: 1, points: 1 },
  ]);

  app = await buildApp();
  await app.ready();

  ownerCookie = await loginCookie('owner_cls', 'OwnerCls#2026', 'chemora_admin_session', '10.20.0.1');
  teacherACookie = await loginCookie(
    'teacher_cls_a',
    'TeacherACls#2026',
    'chemora_admin_session',
    '10.20.0.2',
  );
  teacherBCookie = await loginCookie(
    'teacher_cls_b',
    'TeacherBCls#2026',
    'chemora_admin_session',
    '10.20.0.3',
  );
  student1Cookie = await loginCookie(
    'stu_cls_1',
    'Student1Cls#2026',
    'chemora_student_session',
    '10.20.0.4',
  );
  student2Cookie = await loginCookie(
    'stu_cls_2',
    'Student2Cls#2026',
    'chemora_student_session',
    '10.20.0.5',
  );
  student3Cookie = await loginCookie(
    'stu_cls_3',
    'Student3Cls#2026',
    'chemora_student_session',
    '10.20.0.6',
  );
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('RBAC: enforces admin-only on /admin/classes (Owner 403, unauth/student 401) and student-only on /student/classes', async () => {
  // Unauthenticated on admin & student
  const unauthAdmin = await app.inject({ method: 'GET', url: '/api/v1/admin/classes' });
  assert.equal(unauthAdmin.statusCode, 401);
  assert.equal(unauthAdmin.json().error.code, 'UNAUTHORIZED');

  const unauthStudent = await app.inject({ method: 'GET', url: '/api/v1/student/classes' });
  assert.equal(unauthStudent.statusCode, 401);
  assert.equal(unauthStudent.json().error.code, 'UNAUTHORIZED');

  // Owner gets 403 on /admin/classes
  const ownerList = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes',
    headers: { cookie: ownerCookie },
  });
  assert.equal(ownerList.statusCode, 403);
  assert.equal(ownerList.json().error.code, 'FORBIDDEN');

  const ownerCreate = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/classes',
    headers: { cookie: ownerCookie },
    payload: { name: 'Lớp của Owner', grade_id: 10 },
  });
  assert.equal(ownerCreate.statusCode, 403);

  // Student cookie rejected with 401 on admin routes
  const stuOnAdmin = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes',
    headers: { cookie: student1Cookie },
  });
  assert.equal(stuOnAdmin.statusCode, 401);

  // Admin cookie rejected with 401 on student routes
  const adminOnStudent = await app.inject({
    method: 'GET',
    url: '/api/v1/student/classes',
    headers: { cookie: teacherACookie },
  });
  assert.equal(adminOnStudent.statusCode, 401);

  const adminJoinStudent = await app.inject({
    method: 'POST',
    url: '/api/v1/student/classes/join',
    headers: { cookie: teacherACookie },
    payload: { join_code: 'ABC234' },
  });
  assert.equal(adminJoinStudent.statusCode, 401);
});

test('Teacher class CRUD, join code generation, validation, and teacher isolation', async () => {
  // Validation error on invalid grade / short name
  const badCreate = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/classes',
    headers: { cookie: teacherACookie },
    payload: { name: 'A1', grade_id: 9 },
  });
  assert.equal(badCreate.statusCode, 400);
  assert.equal(badCreate.json().error.code, 'VALIDATION_ERROR');

  // Teacher A creates Class A
  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/classes',
    headers: { cookie: teacherACookie },
    payload: {
      name: 'Hóa 10A1 - Năm học 2026',
      grade_id: 10,
      description: 'Lớp chuyên Hóa buổi sáng',
    },
  });
  assert.equal(createRes.statusCode, 201);
  const created = createRes.json().data;
  classAId = created.id;
  classAJoinCode = created.join_code;

  assert.match(classAJoinCode, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(created.grade_id, 10);
  assert.equal(created.is_archived, false);
  assert.equal(created.member_count, 0);
  assert.equal(created.assignment_count, 0);

  // Teacher A lists active classes
  const listA = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes',
    headers: { cookie: teacherACookie },
  });
  assert.equal(listA.statusCode, 200);
  assert.equal(listA.json().data.length, 1);
  assert.equal(listA.json().data[0].id, classAId);

  // Teacher B cannot see or edit Teacher A's class
  const listB = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes',
    headers: { cookie: teacherBCookie },
  });
  assert.equal(listB.statusCode, 200);
  assert.equal(listB.json().data.length, 0);

  const detailB = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}`,
    headers: { cookie: teacherBCookie },
  });
  assert.equal(detailB.statusCode, 404);

  const patchB = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}`,
    headers: { cookie: teacherBCookie },
    payload: { name: 'Chiếm quyền lớp' },
  });
  assert.equal(patchB.statusCode, 404);

  const assignB = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${classAId}/assignments`,
    headers: { cookie: teacherBCookie },
    payload: { exam_id: teacherBPublishedExamId },
  });
  assert.equal(assignB.statusCode, 404);

  // Teacher A cannot assign Teacher B's exam or own draft exam
  const foreignExamRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${classAId}/assignments`,
    headers: { cookie: teacherACookie },
    payload: { exam_id: teacherBPublishedExamId },
  });
  assert.equal(foreignExamRes.statusCode, 404);

  const draftExamRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${classAId}/assignments`,
    headers: { cookie: teacherACookie },
    payload: { exam_id: teacherADraftExamId },
  });
  assert.equal(draftExamRes.statusCode, 400);
  assert.equal(draftExamRes.json().error.code, 'VALIDATION_ERROR');

  // Teacher A updates class description
  const patchA = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}`,
    headers: { cookie: teacherACookie },
    payload: { description: 'Lớp Hóa 10A1 - Cô Minh Thư phụ trách' },
  });
  assert.equal(patchA.statusCode, 200);
  assert.equal(patchA.json().data.description, 'Lớp Hóa 10A1 - Cô Minh Thư phụ trách');
});

test('Join code lifecycle: invalid 404, valid 201, duplicate idempotent 200, archived class blocks new joins 409', async () => {
  // Invalid code -> 404
  const badJoin = await app.inject({
    method: 'POST',
    url: '/api/v1/student/classes/join',
    headers: { cookie: student1Cookie },
    payload: { join_code: 'NOPE99' },
  });
  assert.equal(badJoin.statusCode, 404);
  assert.equal(badJoin.json().error.code, 'NOT_FOUND');

  // Student 1 joins with lowercase & whitespace -> 201
  const join1 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/classes/join',
    headers: { cookie: student1Cookie },
    payload: { join_code: `  ${classAJoinCode.toLowerCase()}  ` },
  });
  assert.equal(join1.statusCode, 201);
  assert.deepEqual(join1.json().data, {
    class_id: classAId,
    name: 'Hóa 10A1 - Năm học 2026',
    already_joined: false,
  });

  // Duplicate join -> idempotent 200
  const dupJoin1 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/classes/join',
    headers: { cookie: student1Cookie },
    payload: { join_code: classAJoinCode },
  });
  assert.equal(dupJoin1.statusCode, 200);
  assert.deepEqual(dupJoin1.json().data, {
    class_id: classAId,
    name: 'Hóa 10A1 - Năm học 2026',
    already_joined: true,
  });

  // Student 2 joins -> 201
  const join2 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/classes/join',
    headers: { cookie: student2Cookie },
    payload: { join_code: classAJoinCode },
  });
  assert.equal(join2.statusCode, 201);

  // Student 3 (not a member) gets 404 on Class A detail
  const stu3Detail = await app.inject({
    method: 'GET',
    url: `/api/v1/student/classes/${classAId}`,
    headers: { cookie: student3Cookie },
  });
  assert.equal(stu3Detail.statusCode, 404);

  // Create a second class, archive it, verify archived filtering and 409 on join & assign
  const createArchivedRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/classes',
    headers: { cookie: teacherACookie },
    payload: { name: 'Lớp Hóa 10 cũ (Lưu trữ)', grade_id: 10 },
  });
  assert.equal(createArchivedRes.statusCode, 201);
  const archivedClassId = createArchivedRes.json().data.id as string;
  const archivedJoinCode = createArchivedRes.json().data.join_code as string;

  const archivePatch = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${archivedClassId}`,
    headers: { cookie: teacherACookie },
    payload: { is_archived: true },
  });
  assert.equal(archivePatch.statusCode, 200);
  assert.equal(archivePatch.json().data.is_archived, true);

  // Archived filter check
  const activeOnly = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes?archived=active',
    headers: { cookie: teacherACookie },
  });
  assert.equal(activeOnly.json().data.length, 1);

  const archivedOnly = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes?archived=archived',
    headers: { cookie: teacherACookie },
  });
  assert.equal(archivedOnly.json().data.length, 1);
  assert.equal(archivedOnly.json().data[0].id, archivedClassId);

  const allClasses = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/classes?archived=all',
    headers: { cookie: teacherACookie },
  });
  assert.equal(allClasses.json().data.length, 2);

  // Student 3 tries to join archived class -> 409
  const joinArchived = await app.inject({
    method: 'POST',
    url: '/api/v1/student/classes/join',
    headers: { cookie: student3Cookie },
    payload: { join_code: archivedJoinCode },
  });
  assert.equal(joinArchived.statusCode, 409);
  assert.equal(joinArchived.json().error.code, 'CONFLICT');

  // Teacher A tries to assign exam to archived class -> 409
  const assignArchived = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${archivedClassId}/assignments`,
    headers: { cookie: teacherACookie },
    payload: { exam_id: teacherAPublishedPracticeExamId },
  });
  assert.equal(assignArchived.statusCode, 409);
  assert.equal(assignArchived.json().error.code, 'CONFLICT');
});

test('Pre-assignment attempt exclusion: prior completion & in-progress attempts NEVER count toward a new assignment', async () => {
  // Student 1 completes the published practice exam BEFORE Teacher A assigns it
  const preStart1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${teacherAPublishedPracticeExamId}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(preStart1.statusCode, 201);
  const preAttempt1Id = preStart1.json().data.attempt_id as string;

  const preSubmit1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${preAttempt1Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: q1Id, value: 'B' },
        { question_id: q2Id, value: 'C' },
      ],
    },
  });
  assert.equal(preSubmit1.statusCode, 200);
  assert.equal(preSubmit1.json().data.score, 2);

  // Student 2 also starts the same exam BEFORE assignment and leaves it in_progress
  const preStart2 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${teacherAPublishedPracticeExamId}/attempts`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(preStart2.statusCode, 201);

  // Ensure strictly later timestamp for assignment creation
  await sleep(20);

  // Teacher A assigns the exam to Class A with future due_at
  const futureDueAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const createAssignRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${classAId}/assignments`,
    headers: { cookie: teacherACookie },
    payload: {
      exam_id: teacherAPublishedPracticeExamId,
      title: 'Bài tập tuần 1: Cấu tạo nguyên tử',
      instructions: 'Hoàn thành trước buổi học thứ 5.',
      due_at: futureDueAt,
    },
  });
  assert.equal(createAssignRes.statusCode, 201);
  const createdAssign = createAssignRes.json().data;
  assignment1Id = createdAssign.id;
  assert.equal(createdAssign.title, 'Bài tập tuần 1: Cấu tạo nguyên tử');
  assert.equal(createdAssign.stats.total_members, 2);
  assert.equal(createdAssign.stats.pending_count, 2);
  assert.equal(createdAssign.stats.submitted_count, 0);

  // Report MUST show both Student 1 and Student 2 as pending (pre-assignment attempts excluded!)
  const reportRes = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/report`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(reportRes.statusCode, 200);
  const report = reportRes.json().data;
  assert.equal(report.summary.total_members, 2);
  assert.equal(report.summary.submitted_count, 0);
  assert.equal(report.summary.pending_count, 2);
  assert.equal(report.summary.in_progress_count, 0);
  assert.equal(report.summary.avg_score, null);

  for (const row of report.rows) {
    assert.equal(row.status, 'pending');
    assert.equal(row.attempt_id, null);
    assert.equal(row.score, null);
    assert.equal(row.started_at, null);
    assert.equal(row.submitted_at, null);
    assert.equal(row.is_late, false);
  }

  // Student 1 sees assignment as pending in both list & detail
  const stu1Classes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/classes',
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1Classes.statusCode, 200);
  assert.equal(stu1Classes.json().data[0].assignment_count, 1);
  assert.equal(stu1Classes.json().data[0].pending_count, 1);
  assert.equal(stu1Classes.json().data[0].instructor_name, 'Cô Minh Thư');
});

test('Post-assignment start, resume, submit, on-time vs late attribution, and overdue timed finalization', async () => {
  assert.ok(assignment1Id, 'Expected assignment1Id from previous lifecycle step');

  // Student 1 concurrently starts Assignment 1 -> creates ONE brand-new post-assignment attempt
  const [start1a, start1b] = await Promise.all([
    app.inject({
      method: 'POST',
      url: `/api/v1/student/classes/${classAId}/assignments/${assignment1Id}/start`,
      headers: { cookie: student1Cookie },
    }),
    app.inject({
      method: 'POST',
      url: `/api/v1/student/classes/${classAId}/assignments/${assignment1Id}/start`,
      headers: { cookie: student1Cookie },
    }),
  ]);
  const startStatuses = [start1a.statusCode, start1b.statusCode].sort();
  assert.deepEqual(startStatuses, [200, 201]);
  assert.equal(start1a.json().data.attempt_id, start1b.json().data.attempt_id);
  const start1Data = start1a.statusCode === 201 ? start1a.json().data : start1b.json().data;
  assert.equal(start1Data.already_submitted, false);
  assert.equal(start1Data.resumed, false);
  assert.equal(start1Data.exam_id, teacherAPublishedPracticeExamId);
  student1Assignment1AttemptId = start1Data.attempt_id;

  // Calling start again while in_progress resumes the same attempt
  const resume1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/classes/${classAId}/assignments/${assignment1Id}/start`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(resume1.statusCode, 200);
  assert.equal(resume1.json().data.attempt_id, student1Assignment1AttemptId);
  assert.equal(resume1.json().data.resumed, true);
  assert.equal(resume1.json().data.already_submitted, false);

  // Report shows Student 1 in_progress, Student 2 pending
  const midReport = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/report`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(midReport.statusCode, 200);
  assert.equal(midReport.json().data.summary.in_progress_count, 1);
  assert.equal(midReport.json().data.summary.pending_count, 1);
  const midRow1 = midReport.json().data.rows.find((r: { student_id: string }) => r.student_id === student1Id);
  assert.equal(midRow1.status, 'in_progress');
  assert.equal(midRow1.attempt_id, student1Assignment1AttemptId);

  // Student 1 submits before due_at -> on_time with score 2
  const submit1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${student1Assignment1AttemptId}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: q1Id, value: 'B' },
        { question_id: q2Id, value: 'C' },
      ],
    },
  });
  assert.equal(submit1.statusCode, 200);
  assert.equal(submit1.json().data.score, 2);

  // Starting again after submit returns already_submitted: true without overwriting
  const restart1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/classes/${classAId}/assignments/${assignment1Id}/start`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(restart1.statusCode, 200);
  assert.equal(restart1.json().data.already_submitted, true);
  assert.equal(restart1.json().data.attempt_id, student1Assignment1AttemptId);

  // Report shows Student 1 as on_time
  const afterSubmitReport = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/report`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(afterSubmitReport.statusCode, 200);
  const report1Data = afterSubmitReport.json().data;
  assert.equal(report1Data.summary.submitted_count, 1);
  assert.equal(report1Data.summary.on_time_count, 1);
  assert.equal(report1Data.summary.late_count, 0);
  assert.equal(report1Data.summary.pending_count, 1);
  assert.equal(report1Data.summary.avg_score, 2);

  const stu1Row = report1Data.rows.find((r: { student_id: string }) => r.student_id === student1Id);
  assert.equal(stu1Row.status, 'on_time');
  assert.equal(stu1Row.is_late, false);
  assert.equal(stu1Row.score, 2);
  assert.equal(stu1Row.max_score, 2);

  // Late submission test: Teacher A assigns with due_at in the past
  const pastDueAt = new Date(Date.now() - 60 * 1000).toISOString();
  const lateAssignRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${classAId}/assignments`,
    headers: { cookie: teacherACookie },
    payload: {
      exam_id: teacherAPublishedPracticeExamId,
      due_at: pastDueAt,
    },
  });
  assert.equal(lateAssignRes.statusCode, 201);
  assignmentLateId = lateAssignRes.json().data.id;
  // Title defaults to exam title when omitted
  assert.equal(lateAssignRes.json().data.title, 'Luyện tập Cấu tạo nguyên tử 10A1');

  // Student 2 starts & submits after due_at with 1/2 correct
  const start2 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/classes/${classAId}/assignments/${assignmentLateId}/start`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(start2.statusCode, 201);
  const stu2LateAttemptId = start2.json().data.attempt_id as string;

  const submit2 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${stu2LateAttemptId}/submit`,
    headers: { cookie: student2Cookie },
    payload: {
      answers: [
        { question_id: q1Id, value: 'B' }, // correct (1 pt)
        { question_id: q2Id, value: 'A' }, // wrong (0 pt)
      ],
    },
  });
  assert.equal(submit2.statusCode, 200);
  assert.equal(submit2.json().data.score, 1);

  const lateReport = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignmentLateId}/report`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(lateReport.statusCode, 200);
  assert.equal(lateReport.json().data.summary.late_count, 1);
  assert.equal(lateReport.json().data.summary.on_time_count, 0);
  assert.equal(lateReport.json().data.summary.avg_score, 1);
  const stu2Row = lateReport.json().data.rows.find(
    (r: { student_id: string }) => r.student_id === student2Id,
  );
  assert.equal(stu2Row.status, 'late');
  assert.equal(stu2Row.is_late, true);
  assert.equal(stu2Row.score, 1);

  // Overdue timed attempt lazy finalization in report
  const timedAssignRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/classes/${classAId}/assignments`,
    headers: { cookie: teacherACookie },
    payload: {
      exam_id: teacherAPublishedTimedExamId,
      title: 'Kiểm tra có giờ Chương 1',
      due_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
  });
  assert.equal(timedAssignRes.statusCode, 201);
  const timedAssignmentId = timedAssignRes.json().data.id as string;

  const startTimed = await app.inject({
    method: 'POST',
    url: `/api/v1/student/classes/${classAId}/assignments/${timedAssignmentId}/start`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(startTimed.statusCode, 201);
  const timedAttemptId = startTimed.json().data.attempt_id as string;

  const saveDraft = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/attempts/${timedAttemptId}/draft`,
    headers: { cookie: student1Cookie },
    payload: { answers: { [q1Id]: 'B' } },
  });
  assert.equal(saveDraft.statusCode, 200);

  // Force timer expiry in DB
  await dbRef
    .update(examAttemptsTable)
    .set({ expiresAt: new Date(Date.now() - 5000) })
    .where(eq(examAttemptsTable.id, timedAttemptId));

  // Fetching report lazily finalizes the expired timed attempt and scores saved draft (1/2)
  const timedReport = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}/assignments/${timedAssignmentId}/report`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(timedReport.statusCode, 200);
  const timedRow1 = timedReport.json().data.rows.find(
    (r: { student_id: string }) => r.student_id === student1Id,
  );
  assert.equal(timedRow1.status, 'on_time');
  assert.equal(timedRow1.score, 1);
  assert.ok(timedRow1.submitted_at);

  // Clean up timed assignment via DELETE
  const delTimed = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/classes/${classAId}/assignments/${timedAssignmentId}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(delTimed.statusCode, 200);
  assert.deepEqual(delTimed.json().data, { deleted: true });

  const delTimedAgain = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/classes/${classAId}/assignments/${timedAssignmentId}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(delTimedAgain.statusCode, 404);
});

test('Private feedback isolation: visible only to target student, non-member feedback rejected with 404', async () => {
  assert.ok(assignment1Id, 'Expected assignment1Id from previous lifecycle step');
  const feedbackText = 'Con làm rất cẩn thận, chú ý thêm phần cấu hình electron nhé!';
  const fbRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/feedback/${student1Id}`,
    headers: { cookie: teacherACookie },
    payload: { feedback: feedbackText },
  });
  assert.equal(fbRes.statusCode, 200);
  assert.equal(fbRes.json().data.student_id, student1Id);
  assert.equal(fbRes.json().data.teacher_feedback, feedbackText);
  assert.ok(fbRes.json().data.feedback_updated_at);

  // Teacher B cannot write feedback on Teacher A's class
  const fbTeacherB = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/feedback/${student1Id}`,
    headers: { cookie: teacherBCookie },
    payload: { feedback: 'Nhận xét trái phép' },
  });
  assert.equal(fbTeacherB.statusCode, 404);

  // Teacher A cannot write feedback for non-member Student 3
  const fbNonMember = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/feedback/${student3Id}`,
    headers: { cookie: teacherACookie },
    payload: { feedback: 'Không phải học sinh lớp này' },
  });
  assert.equal(fbNonMember.statusCode, 404);

  // Student 1 sees their private feedback in GET /student/classes/:id
  const stu1Detail = await app.inject({
    method: 'GET',
    url: `/api/v1/student/classes/${classAId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1Detail.statusCode, 200);
  const stu1Assign1 = stu1Detail
    .json()
    .data.assignments.find((a: { id: string }) => a.id === assignment1Id);
  assert.equal(stu1Assign1.teacher_feedback, feedbackText);
  assert.ok(stu1Assign1.feedback_updated_at);
  assert.equal(stu1Assign1.status, 'on_time');
  assert.equal(stu1Assign1.score, 2);

  // Student 2 NEVER sees Student 1's feedback or answer keys
  const stu2Detail = await app.inject({
    method: 'GET',
    url: `/api/v1/student/classes/${classAId}`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(stu2Detail.statusCode, 200);
  const stu2RawBody = stu2Detail.body;
  assert.ok(!stu2RawBody.includes(feedbackText), 'Student 2 must never see Student 1 feedback');
  assert.ok(!stu2RawBody.includes('correct_option'), 'Student class detail must never leak answer keys');
  const stu2Assign1 = stu2Detail
    .json()
    .data.assignments.find((a: { id: string }) => a.id === assignment1Id);
  assert.equal(stu2Assign1.teacher_feedback, null);
  assert.equal(stu2Assign1.status, 'pending');

  // Clearing feedback sets teacher_feedback & feedback_updated_at to null
  const clearFb = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/feedback/${student1Id}`,
    headers: { cookie: teacherACookie },
    payload: { feedback: null },
  });
  assert.equal(clearFb.statusCode, 200);
  assert.equal(clearFb.json().data.teacher_feedback, null);
  assert.equal(clearFb.json().data.feedback_updated_at, null);
});

test('Member removal removes class access/report row while preserving shared library & global attempt history', async () => {
  assert.ok(assignment1Id, 'Expected assignment1Id from previous lifecycle step');
  assert.ok(student1Assignment1AttemptId, 'Expected student1Assignment1AttemptId from previous lifecycle step');
  // Teacher B cannot remove Student 1 from Teacher A's class
  const foreignRemove = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/classes/${classAId}/members/${student1Id}`,
    headers: { cookie: teacherBCookie },
  });
  assert.equal(foreignRemove.statusCode, 404);

  // Teacher A removes Student 1 from Class A
  const removeRes = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/classes/${classAId}/members/${student1Id}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(removeRes.statusCode, 200);
  assert.deepEqual(removeRes.json().data, { removed: true });

  // Removing again returns 404
  const removeAgain = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/classes/${classAId}/members/${student1Id}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(removeAgain.statusCode, 404);

  // Class detail and report no longer include Student 1
  const classDetailAfter = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(classDetailAfter.statusCode, 200);
  assert.equal(classDetailAfter.json().data.member_count, 1);
  assert.equal(classDetailAfter.json().data.members.length, 1);
  assert.equal(classDetailAfter.json().data.members[0].student_id, student2Id);

  const reportAfter = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/classes/${classAId}/assignments/${assignment1Id}/report`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(reportAfter.statusCode, 200);
  assert.equal(reportAfter.json().data.summary.total_members, 1);
  assert.equal(reportAfter.json().data.rows.length, 1);
  assert.equal(reportAfter.json().data.rows[0].student_id, student2Id);

  // Student 1 loses class access
  const stu1ClassAccess = await app.inject({
    method: 'GET',
    url: `/api/v1/student/classes/${classAId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1ClassAccess.statusCode, 404);

  const stu1ClassList = await app.inject({
    method: 'GET',
    url: '/api/v1/student/classes',
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1ClassList.statusCode, 200);
  assert.equal(stu1ClassList.json().data.length, 0);

  // Student 1 STILL has access to global exams library and their historical attempt result
  const globalExams = await app.inject({
    method: 'GET',
    url: '/api/v1/student/exams',
    headers: { cookie: student1Cookie },
  });
  assert.equal(globalExams.statusCode, 200);
  assert.ok(
    globalExams
      .json()
      .data.some((e: { id: string }) => e.id === teacherAPublishedPracticeExamId),
  );

  const attemptResult = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${student1Assignment1AttemptId}/result`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(attemptResult.statusCode, 200);
  assert.equal(attemptResult.json().data.score, 2);
  assert.equal(attemptResult.json().data.max_score, 2);

  // Archived class blocks student from starting assignment (409)
  const archiveClassA = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}`,
    headers: { cookie: teacherACookie },
    payload: { is_archived: true },
  });
  assert.equal(archiveClassA.statusCode, 200);

  const startArchived = await app.inject({
    method: 'POST',
    url: `/api/v1/student/classes/${classAId}/assignments/${assignment1Id}/start`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(startArchived.statusCode, 409);

  // Unarchive class A and unpublish exam -> student cannot start unpublished exam assignment (400)
  const unarchiveClassA = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/classes/${classAId}`,
    headers: { cookie: teacherACookie },
    payload: { is_archived: false },
  });
  assert.equal(unarchiveClassA.statusCode, 200);

  const { exams: examsTable } = await import('../src/db/schema.js');
  await dbRef
    .update(examsTable)
    .set({ isPublished: false })
    .where(eq(examsTable.id, teacherAPublishedPracticeExamId));

  const startUnpublished = await app.inject({
    method: 'POST',
    url: `/api/v1/student/classes/${classAId}/assignments/${assignment1Id}/start`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(startUnpublished.statusCode, 400);
  assert.equal(startUnpublished.json().error.code, 'VALIDATION_ERROR');
});
