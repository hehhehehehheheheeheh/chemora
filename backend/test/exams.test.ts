import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { and, eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '40';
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
let adminBCookie = '';
let student1Cookie = '';
let student2Cookie = '';
let adminAId = '';
let student1Id = '';
let adminAChapterId = '';
let adminBChapterId = '';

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
    { chapters, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  await db.insert(teachers).values({
    email: 'owner@exams.test',
    username: 'owner_exam',
    passwordHash: await hashPassword('OwnerPass#2026'),
    fullName: 'Chủ hệ thống',
    role: 'owner',
    isActive: true,
  });

  const [adminA] = await db
    .insert(teachers)
    .values({
      email: 'admin-a@exams.test',
      username: 'admin_exam_a',
      passwordHash: await hashPassword('AdminAPass#2026'),
      fullName: 'Cô Lan',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminAId = adminA!.id;

  const [adminB] = await db
    .insert(teachers)
    .values({
      email: 'admin-b@exams.test',
      username: 'admin_exam_b',
      passwordHash: await hashPassword('AdminBPass#2026'),
      fullName: 'Thầy Hùng',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });

  const [chA] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminA!.id,
      orderIndex: 1,
      symbol: 'Ng',
      title: 'Chương của Cô Lan',
      slug: 'chuong-co-lan',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  adminAChapterId = chA!.id;

  const [chB] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminB!.id,
      orderIndex: 1,
      symbol: 'Lk',
      title: 'Chương của Thầy Hùng',
      slug: 'chuong-thay-hung',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  adminBChapterId = chB!.id;

  const insertedStudents = await db
    .insert(students)
    .values([
      {
        email: 'student1@exams.test',
        username: 'stu_exam_1',
        passwordHash: await hashPassword('StudentOne#2026'),
        fullName: 'Nguyễn Minh Quân',
        gradeId: 10,
        isActive: true,
      },
      {
        email: 'student2@exams.test',
        username: 'stu_exam_2',
        passwordHash: await hashPassword('StudentTwo#2026'),
        fullName: 'Trần Bảo Ngọc',
        gradeId: 10,
        isActive: true,
      },
    ])
    .returning({ id: students.id, username: students.username });
  student1Id = insertedStudents.find((s) => s.username === 'stu_exam_1')!.id;

  app = await buildApp();
  assert.equal(app.hasRoute({ method: 'GET', url: '/api/v1/admin/exams' }), true);
  await app.ready();

  ownerCookie = await loginCookie('owner_exam', 'OwnerPass#2026', 'chemora_admin_session', '10.8.0.1');
  adminACookie = await loginCookie('admin_exam_a', 'AdminAPass#2026', 'chemora_admin_session', '10.8.0.2');
  adminBCookie = await loginCookie('admin_exam_b', 'AdminBPass#2026', 'chemora_admin_session', '10.8.0.3');
  student1Cookie = await loginCookie('stu_exam_1', 'StudentOne#2026', 'chemora_student_session', '10.8.0.4');
  student2Cookie = await loginCookie('stu_exam_2', 'StudentTwo#2026', 'chemora_student_session', '10.8.0.5');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

function buildSampleQuestions() {
  return [
    {
      type: 'mcq' as const,
      difficulty: 'easy' as const,
      points: 2,
      content_json: {
        prompt_md: 'Nguyên tố nào có số hiệu nguyên tử Z = 8?',
        image_url: 'https://example.com/oxygen.png',
        options: [
          { id: 'A', text_md: '$\\ce{N}$' },
          { id: 'B', text_md: '$\\ce{O}$' },
          { id: 'C', text_md: '$\\ce{F}$' },
          { id: 'D', text_md: '$\\ce{C}$' },
        ],
      },
      answer_key_json: { correct_option: 'B' },
      explanation_md: 'Oxi ($\\ce{O}$) có $Z = 8$.',
    },
    {
      type: 'true_false_4' as const,
      difficulty: 'medium' as const,
      points: 4,
      content_json: {
        prompt_md: 'Xét phân tử $\\ce{H2O}$:',
        statements: [
          { id: 'a', text_md: 'Có liên kết cộng hóa trị phân cực.' },
          { id: 'b', text_md: 'Là phân tử không phân cực.' },
          { id: 'c', text_md: 'Có thể tạo liên kết hydrogen.' },
          { id: 'd', text_md: 'Phân tử khối bằng 18 amu.' },
        ],
      },
      answer_key_json: {
        answers: { a: true, b: false, c: true, d: true },
      },
      explanation_md: 'Nước là phân tử phân cực nên mệnh đề b sai.',
    },
    {
      type: 'short_calc' as const,
      difficulty: 'hard' as const,
      points: 2,
      content_json: {
        prompt_md: 'Tính hiệu số oxi hóa của $\\ce{O2}$ trong đơn chất.',
        unit: '',
      },
      answer_key_json: {
        expected_value: 0,
        tolerance: 0,
      },
      explanation_md: 'Số oxi hóa của nguyên tố trong đơn chất luôn bằng 0.',
    },
    {
      type: 'short_calc' as const,
      difficulty: 'medium' as const,
      points: 2,
      content_json: {
        prompt_md: 'Thể tích 0,1 mol khí ở đkc (25°C, 1 bar)?',
        unit: 'L',
      },
      answer_key_json: {
        expected_value: 2.479,
        tolerance: 0.01,
      },
      explanation_md: '$V = 0,1 \\times 24,79 = 2,479$ L.',
    },
  ];
}

test('admin exam authoring, strict validation, tenant isolation, lock on publish, and duplicate', async () => {
  // Owner is forbidden from /api/v1/admin/exams*
  assert.equal(
    (await app.inject({ method: 'GET', url: '/api/v1/admin/exams', headers: { cookie: ownerCookie } })).statusCode,
    403,
  );

  // Reject creating exam with chapter owned by another admin
  const wrongChapterRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề sai chương',
      grade_id: 10,
      chapter_id: adminBChapterId,
      category: 'practice',
      duration_minutes: 15,
      is_published: false,
      questions: buildSampleQuestions(),
    },
  });
  assert.equal(wrongChapterRes.statusCode, 400);

  // Reject publishing empty exam
  const emptyPublishRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề rỗng xuất bản',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 15,
      is_published: true,
      questions: [],
    },
  });
  assert.equal(emptyPublishRes.statusCode, 400);

  // Reject invalid MCQ correct_option not in options
  const badMcqRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề sai MCQ',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 15,
      is_published: false,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 1,
          content_json: {
            prompt_md: 'Câu 1',
            options: [
              { id: 'A', text_md: 'A' },
              { id: 'B', text_md: 'B' },
            ],
          },
          answer_key_json: { correct_option: 'D' },
        },
      ],
    },
  });
  assert.equal(badMcqRes.statusCode, 400);

  // Admin A creates draft exam with valid chapter & mixed questions
  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề luyện tập tổng hợp Hóa 10',
      grade_id: 10,
      chapter_id: adminAChapterId,
      category: 'practice',
      duration_minutes: 30,
      is_published: false,
      questions: buildSampleQuestions(),
    },
  });
  assert.equal(createRes.statusCode, 201);
  const created = createRes.json().data;
  assert.equal(created.total_points, 10);
  assert.equal(created.question_count, 4);
  assert.equal(created.is_locked, false);
  assert.equal(created.is_published, false);

  // Admin A can edit own unpublished draft with 0 attempts
  const editDraftRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/exams/${created.id}`,
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề luyện tập tổng hợp Hóa 10 (Đã sửa)',
      grade_id: 10,
      chapter_id: adminAChapterId,
      category: 'practice',
      duration_minutes: 25,
      is_published: false,
      questions: buildSampleQuestions(),
    },
  });
  assert.equal(editDraftRes.statusCode, 200);
  assert.equal(editDraftRes.json().data.title, 'Đề luyện tập tổng hợp Hóa 10 (Đã sửa)');

  // Publish exam
  const pubRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/exams/${created.id}/publish`,
    headers: { cookie: adminACookie },
    payload: { is_published: true },
  });
  assert.equal(pubRes.statusCode, 200);
  assert.equal(pubRes.json().data.is_published, true);
  assert.equal(pubRes.json().data.is_locked, true);

  // Admin B cannot see or touch Admin A's exam
  const adminBList = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminBCookie },
  });
  assert.equal(adminBList.statusCode, 200);
  assert.equal(adminBList.json().data.length, 0);

  assert.equal(
    (await app.inject({ method: 'GET', url: `/api/v1/admin/exams/${created.id}`, headers: { cookie: adminBCookie } })).statusCode,
    404,
  );
  assert.equal(
    (await app.inject({ method: 'PUT', url: `/api/v1/admin/exams/${created.id}`, headers: { cookie: adminBCookie }, payload: { title: 'Hack', grade_id: 10, category: 'practice', duration_minutes: 10, questions: buildSampleQuestions() } })).statusCode,
    404,
  );
  assert.equal(
    (await app.inject({ method: 'PATCH', url: `/api/v1/admin/exams/${created.id}/publish`, headers: { cookie: adminBCookie }, payload: { is_published: false } })).statusCode,
    404,
  );
  assert.equal(
    (await app.inject({ method: 'GET', url: `/api/v1/admin/exams/${created.id}/results`, headers: { cookie: adminBCookie } })).statusCode,
    404,
  );
  assert.equal(
    (await app.inject({ method: 'GET', url: `/api/v1/admin/exams/${created.id}/results`, headers: { cookie: ownerCookie } })).statusCode,
    403,
  );

  // Editing published exam returns 409 CONFLICT
  const lockedEditRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/exams/${created.id}`,
    headers: { cookie: adminACookie },
    payload: {
      title: 'Cố sửa đề đã xuất bản',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 25,
      is_published: true,
      questions: buildSampleQuestions(),
    },
  });
  assert.equal(lockedEditRes.statusCode, 409);
  assert.equal(lockedEditRes.json().error.code, 'CONFLICT');

  // Duplicating published exam creates brand-new editable draft
  const dupRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/exams/${created.id}/duplicate`,
    headers: { cookie: adminACookie },
  });
  assert.equal(dupRes.statusCode, 201);
  const dup = dupRes.json().data;
  assert.notEqual(dup.id, created.id);
  assert.equal(dup.is_published, false);
  assert.equal(dup.is_locked, false);
  assert.ok(dup.title.endsWith('(Bản sao)'));
  assert.equal(dup.questions.length, 4);
});

test('student exam reliability: draft save/resume, strict grading edge cases, duplicate submit, isolation, and admin results', async () => {
  // Create & publish mixed exam by Admin A
  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề kiểm tra chấm điểm chặt chẽ',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 30,
      is_published: true,
      questions: buildSampleQuestions(),
    },
  });
  assert.equal(createRes.statusCode, 201);
  const exam = createRes.json().data;
  const [qMcq, qTf, qZeroCalc, qDecimalCalc] = exam.questions;

  // Student 1 starts attempt
  const startRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(startRes.statusCode, 201);
  const attempt = startRes.json().data;
  assert.deepEqual(attempt.draft_answers, {});

  // Ensure NO secret keys leak pre-submit
  for (const q of attempt.questions) {
    assert.equal('answer_key_json' in q, false);
    assert.equal('explanation_md' in q, false);
  }

  // Starting again reuses existing non-expired in_progress attempt
  const reuseRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(reuseRes.statusCode, 200);
  assert.equal(reuseRes.json().data.attempt_id, attempt.attempt_id);

  // Draft rejects invalid string "false" for true_false_4
  const badDraftRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/attempts/${attempt.attempt_id}/draft`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: {
        [qTf.id]: { a: 'false' },
      },
    },
  });
  assert.equal(badDraftRes.statusCode, 400);

  // Draft saves valid answers and resume returns exact saved answers
  const saveDraftRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/attempts/${attempt.attempt_id}/draft`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: {
        [qMcq.id]: 'b',
        [qTf.id]: { a: true, b: false },
        [qDecimalCalc.id]: '2,48',
      },
    },
  });
  assert.equal(saveDraftRes.statusCode, 200);

  const resumeRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${attempt.attempt_id}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(resumeRes.statusCode, 200);
  assert.deepEqual(resumeRes.json().data.draft_answers, {
    [qMcq.id]: 'B',
    [qTf.id]: { a: true, b: false },
    [qDecimalCalc.id]: '2,48',
  });

  // Wrong student gets 403 on all attempt endpoints
  assert.equal(
    (await app.inject({ method: 'GET', url: `/api/v1/student/attempts/${attempt.attempt_id}`, headers: { cookie: student2Cookie } })).statusCode,
    403,
  );
  assert.equal(
    (await app.inject({ method: 'PATCH', url: `/api/v1/student/attempts/${attempt.attempt_id}/draft`, headers: { cookie: student2Cookie }, payload: { answers: {} } })).statusCode,
    403,
  );
  assert.equal(
    (await app.inject({ method: 'POST', url: `/api/v1/student/attempts/${attempt.attempt_id}/submit`, headers: { cookie: student2Cookie }, payload: { answers: [] } })).statusCode,
    403,
  );

  // Result before submit is blocked (403)
  assert.equal(
    (await app.inject({ method: 'GET', url: `/api/v1/student/attempts/${attempt.attempt_id}/result`, headers: { cookie: student1Cookie } })).statusCode,
    403,
  );

  // Submit with edge-case payloads:
  // - MCQ: 'b' (lowercase) -> correct (+2)
  // - TF4: a='false' (string! must NOT score true), b=false (correct), c=true (correct), d='true' (string! must NOT score true) -> 2/4 = 0.25 * 4 = +1.0
  // - Zero short_calc: '   ' (whitespace! must NOT coerce to 0) -> 0
  // - Decimal short_calc: '2,48' (comma decimal within ±0.01 of 2.479) -> correct (+2)
  const submitRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attempt.attempt_id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: qMcq.id, value: 'b' },
        { question_id: qTf.id, value: { a: 'false', b: false, c: true, d: 'true' } },
        { question_id: qZeroCalc.id, value: '   ' },
        { question_id: qDecimalCalc.id, value: '2,48' },
      ],
    },
  });
  assert.equal(submitRes.statusCode, 200);
  const submitted = submitRes.json().data;
  assert.equal(submitted.score, 5); // 2 + 1 + 0 + 2
  assert.equal(submitted.correct_count, 2); // MCQ + Decimal short_calc
  assert.equal(submitted.is_overtime, false);

  const tfResult = submitted.results.find((r: { question_id: string }) => r.question_id === qTf.id);
  assert.equal(tfResult.is_correct, false);
  assert.equal(tfResult.earned_points, 1);

  const zeroResult = submitted.results.find((r: { question_id: string }) => r.question_id === qZeroCalc.id);
  assert.equal(zeroResult.is_correct, false);
  assert.equal(zeroResult.earned_points, 0);

  // Duplicate submit returns 409
  const dupSubmitRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attempt.attempt_id}/submit`,
    headers: { cookie: student1Cookie },
    payload: { answers: [] },
  });
  assert.equal(dupSubmitRes.statusCode, 409);
  assert.equal(dupSubmitRes.json().error.code, 'ATTEMPT_ALREADY_SUBMITTED');

  // Result endpoint matches submit response consistently (including is_overtime)
  const resultRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${attempt.attempt_id}/result`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(resultRes.statusCode, 200);
  assert.equal(resultRes.json().data.score, 5);
  assert.equal(resultRes.json().data.is_overtime, false);

  // Student attempt history includes this attempt
  const historyRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/attempts',
    headers: { cookie: student1Cookie },
  });
  assert.equal(historyRes.statusCode, 200);
  assert.ok(historyRes.json().data.some((a: { attempt_id: string }) => a.attempt_id === attempt.attempt_id));

  // Admin A sees results without student email/PII
  const adminResultsRes = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/exams/${exam.id}/results`,
    headers: { cookie: adminACookie },
  });
  assert.equal(adminResultsRes.statusCode, 200);
  const adminResults = adminResultsRes.json().data;
  assert.equal(adminResults.summary.total_attempts, 1);
  assert.equal(adminResults.summary.submitted_count, 1);
  assert.equal(adminResults.summary.avg_score, 5);
  assert.equal(adminResults.summary.max_score, 5);
  assert.equal(adminResults.summary.pass_rate, 100);
  assert.equal(adminResults.attempts[0].student_name, 'Nguyễn Minh Quân');
  assert.equal('email' in adminResults.attempts[0], false);
  assert.equal('student_email' in adminResults.attempts[0], false);
  assert.equal('student_id' in adminResults.attempts[0], false);
});

test('timed exam server-enforced deadline: rejects late draft writes and grades strictly from saved draft on overtime', async () => {
  const { db } = await import('../src/db/index.js');
  const { examAttempts } = await import('../src/db/schema.js');

  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Kiểm tra 15 phút (Có giới hạn thời gian)',
      grade_id: 10,
      category: 'chapter_test',
      duration_minutes: 15,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 10,
          content_json: {
            prompt_md: 'Ký hiệu hóa học của Natri?',
            options: [
              { id: 'A', text_md: 'K' },
              { id: 'B', text_md: 'Na' },
            ],
          },
          answer_key_json: { correct_option: 'B' },
          explanation_md: 'Natri ký hiệu là Na.',
        },
      ],
    },
  });
  assert.equal(createRes.statusCode, 201);
  const timedExam = createRes.json().data;
  const qId = timedExam.questions[0].id;

  // Scenario 1: Draft write after expiresAt -> lazily finalizes using previously saved draft & returns 409
  const start1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${timedExam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start1.statusCode, 201);
  const att1Id = start1.json().data.attempt_id;

  // Save correct answer in draft before deadline
  assert.equal(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/v1/student/attempts/${att1Id}/draft`,
        headers: { cookie: student1Cookie },
        payload: { answers: { [qId]: 'B' } },
      })
    ).statusCode,
    200,
  );

  // Expire attempt 1 past deadline + grace
  db.update(examAttempts)
    .set({ expiresAt: new Date(Date.now() - 60_000) })
    .where(eq(examAttempts.id, att1Id))
    .run();

  // Attempt to overwrite draft after deadline -> 409 after lazy finalization
  const lateDraftRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/attempts/${att1Id}/draft`,
    headers: { cookie: student1Cookie },
    payload: { answers: { [qId]: 'A' } },
  });
  assert.equal(lateDraftRes.statusCode, 409);
  assert.equal(lateDraftRes.json().error.code, 'ATTEMPT_ALREADY_SUBMITTED');

  // Result shows overtime=true and preserves pre-deadline saved draft score (10)
  const att1Result = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${att1Id}/result`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(att1Result.statusCode, 200);
  assert.equal(att1Result.json().data.is_overtime, true);
  assert.equal(att1Result.json().data.score, 10);

  // Scenario 2: Submit even 5s after expiresAt (NO grace window) -> ignores late body.answers, clamps submittedAt=expiresAt, grades strictly from draft
  const start2 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${timedExam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start2.statusCode, 201);
  const att2Id = start2.json().data.attempt_id;
  assert.notEqual(att2Id, att1Id);

  // Save WRONG answer in draft before deadline
  assert.equal(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/v1/student/attempts/${att2Id}/draft`,
        headers: { cookie: student1Cookie },
        payload: { answers: { [qId]: 'A' } },
      })
    ).statusCode,
    200,
  );

  // Expire attempt 2 by only 5 seconds past expiresAt (strict server-authoritative deadline)
  const exactExpiry2 = new Date(Date.now() - 5_000);
  db.update(examAttempts)
    .set({ expiresAt: exactExpiry2 })
    .where(eq(examAttempts.id, att2Id))
    .run();

  // Late submit tries to change answer to 'B' (correct) -> server MUST ignore late 'B', grade draft 'A' (0), and clamp submitted_at
  const lateSubmitRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${att2Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: { answers: [{ question_id: qId, value: 'B' }] },
  });
  assert.equal(lateSubmitRes.statusCode, 200);
  assert.equal(lateSubmitRes.json().data.is_overtime, true);
  assert.equal(lateSubmitRes.json().data.score, 0);
  assert.equal(lateSubmitRes.json().data.submitted_at, exactExpiry2.toISOString());

  // GET /result persists and returns is_overtime: true consistently
  const att2Result = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${att2Id}/result`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(att2Result.statusCode, 200);
  assert.equal(att2Result.json().data.is_overtime, true);
  assert.equal(att2Result.json().data.score, 0);
  assert.equal(att2Result.json().data.submitted_at, exactExpiry2.toISOString());

  // Scenario 3: GET /attempts/:attemptId at 5s past expiresAt immediately finalizes (graceMs=0) & returns 409
  const start3 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${timedExam.id}/attempts`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(start3.statusCode, 201);
  const att3Id = start3.json().data.attempt_id;

  db.update(examAttempts)
    .set({ expiresAt: new Date(Date.now() - 5_000) })
    .where(eq(examAttempts.id, att3Id))
    .run();

  const expiredGetRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${att3Id}`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(expiredGetRes.statusCode, 409);
  assert.equal(expiredGetRes.json().error.code, 'ATTEMPT_ALREADY_SUBMITTED');

  // Scenario 4: POST /exams/:examId/attempts when existing timed attempt expired -> finalizes old & starts fresh
  const start4a = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${timedExam.id}/attempts`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(start4a.statusCode, 201);
  const att4aId = start4a.json().data.attempt_id;

  db.update(examAttempts)
    .set({ expiresAt: new Date(Date.now() - 5_000) })
    .where(eq(examAttempts.id, att4aId))
    .run();

  const start4b = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${timedExam.id}/attempts`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(start4b.statusCode, 201);
  assert.notEqual(start4b.json().data.attempt_id, att4aId);

  const att4aResult = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${att4aId}/result`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(att4aResult.statusCode, 200);
  assert.equal(att4aResult.json().data.is_overtime, true);

  // Admin A results page shows all 4 submitted overtime attempts + 1 active attempt
  const adminTimedResults = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/exams/${timedExam.id}/results`,
    headers: { cookie: adminACookie },
  });
  assert.equal(adminTimedResults.statusCode, 200);
  assert.equal(adminTimedResults.json().data.summary.total_attempts, 5);
  assert.equal(adminTimedResults.json().data.summary.submitted_count, 4);
  const submittedTimed = adminTimedResults
    .json()
    .data.attempts.filter((a: { status: string }) => a.status === 'submitted');
  assert.equal(submittedTimed.length, 4);
  assert.ok(submittedTimed.every((a: { is_overtime: boolean }) => a.is_overtime === true));
});

test('draft edit preserves questions referenced by waiting game_rooms and concurrent start creates single active attempt', async () => {
  const { db } = await import('../src/db/index.js');
  const { examAttempts, gameRooms, questions } = await import('../src/db/schema.js');

  // 1. Protect immutable game-room questions during draft exam orphan cleanup
  const draftRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề nháp dùng cho phòng trò chơi',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 15,
      is_published: false,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 5,
          content_json: {
            prompt_md: 'Câu hỏi được gắn vào game room đang chờ',
            options: [
              { id: 'A', text_md: 'Đáp án A' },
              { id: 'B', text_md: 'Đáp án B' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
        },
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 5,
          content_json: {
            prompt_md: 'Câu hỏi nháp không ai tham chiếu (được dọn dẹp)',
            options: [
              { id: 'A', text_md: 'X' },
              { id: 'B', text_md: 'Y' },
            ],
          },
          answer_key_json: { correct_option: 'B' },
        },
      ],
    },
  });
  assert.equal(draftRes.statusCode, 201);
  const draftExam = draftRes.json().data;
  const protectedQuestionId = draftExam.questions[0].id as string;
  const orphanQuestionId = draftExam.questions[1].id as string;

  // Create a waiting game room referencing protectedQuestionId (with zero game_room_answers!)
  db.insert(gameRooms)
    .values({
      joinCode: 'CHM999',
      hostId: adminAId,
      sourceExamId: draftExam.id,
      title: 'Phòng chờ bảo vệ câu hỏi',
      mode: 'speed_race',
      questionIdsJson: [protectedQuestionId],
      questionTimeSeconds: 20,
      status: 'waiting',
    })
    .run();

  // Edit draft exam replacing its questions
  const editRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/exams/${draftExam.id}`,
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề nháp đã cập nhật & xuất bản',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 20,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 10,
          content_json: {
            prompt_md: 'Câu hỏi mới thay thế',
            options: [
              { id: 'A', text_md: 'Mới A' },
              { id: 'B', text_md: 'Mới B' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
        },
      ],
    },
  });
  assert.equal(editRes.statusCode, 200);

  // Verify protectedQuestionId still exists in questions table, while unreferenced orphanQuestionId was cleaned up
  const keptRow = db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.id, protectedQuestionId))
    .get();
  assert.ok(keptRow, 'Question referenced by game_rooms.question_ids_json must NOT be deleted');

  const deletedRow = db
    .select({ id: questions.id })
    .from(questions)
    .where(eq(questions.id, orphanQuestionId))
    .get();
  assert.equal(deletedRow, undefined, 'Unreferenced draft question should be safely cleaned up');

  // 2. Concurrent POST /student/exams/:examId/attempts creates only ONE active attempt
  const concurrentResponses = await Promise.all([
    app.inject({
      method: 'POST',
      url: `/api/v1/student/exams/${draftExam.id}/attempts`,
      headers: { cookie: student1Cookie },
    }),
    app.inject({
      method: 'POST',
      url: `/api/v1/student/exams/${draftExam.id}/attempts`,
      headers: { cookie: student1Cookie },
    }),
    app.inject({
      method: 'POST',
      url: `/api/v1/student/exams/${draftExam.id}/attempts`,
      headers: { cookie: student1Cookie },
    }),
  ]);

  const returnedIds = new Set(
    concurrentResponses.map((r) => {
      assert.ok(r.statusCode === 200 || r.statusCode === 201);
      return r.json().data.attempt_id as string;
    }),
  );
  assert.equal(returnedIds.size, 1, 'All concurrent starts must converge on the same attempt_id');

  const activeRows = db
    .select({ id: examAttempts.id })
    .from(examAttempts)
    .where(
      and(
        eq(examAttempts.examId, draftExam.id),
        eq(examAttempts.studentId, student1Id),
        eq(examAttempts.status, 'in_progress'),
      ),
    )
    .all();
  assert.equal(activeRows.length, 1, 'Database must contain exactly 1 active in_progress attempt');
});
