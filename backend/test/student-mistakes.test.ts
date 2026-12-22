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
let adminCookie = '';
let student1Cookie = '';
let student2Cookie = '';
let chapter10Id = '';
let chapter11Id = '';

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

  const [admin] = await db
    .insert(teachers)
    .values({
      email: 'teacher-mistakes@test.local',
      username: 'teacher_mistakes',
      passwordHash: await hashPassword('TeacherPass#2026'),
      fullName: 'Cô Minh Thư',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });

  const [ch10] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: admin!.id,
      orderIndex: 1,
      symbol: 'Ng',
      title: 'Cấu tạo nguyên tử',
      slug: 'cau-tao-nguyen-tu-mistakes',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  chapter10Id = ch10!.id;

  const [ch11] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: admin!.id,
      orderIndex: 1,
      symbol: 'Cb',
      title: 'Cân bằng hóa học',
      slug: 'can-bang-hoa-hoc-mistakes',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  chapter11Id = ch11!.id;

  await db.insert(students).values([
    {
      email: 'stu1@mistakes.test',
      username: 'stu_mistakes_1',
      passwordHash: await hashPassword('StudentOne#2026'),
      fullName: 'Lê Hoàng Nam',
      gradeId: 10,
      isActive: true,
    },
    {
      email: 'stu2@mistakes.test',
      username: 'stu_mistakes_2',
      passwordHash: await hashPassword('StudentTwo#2026'),
      fullName: 'Phạm Thảo Vy',
      gradeId: 10,
      isActive: true,
    },
  ]);

  app = await buildApp();
  await app.ready();

  adminCookie = await loginCookie('teacher_mistakes', 'TeacherPass#2026', 'chemora_admin_session', '10.9.0.1');
  student1Cookie = await loginCookie('stu_mistakes_1', 'StudentOne#2026', 'chemora_student_session', '10.9.0.2');
  student2Cookie = await loginCookie('stu_mistakes_2', 'StudentTwo#2026', 'chemora_student_session', '10.9.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('auth guard: unauthenticated and admin cookie are rejected with 401 on all student mistakes routes', async () => {
  const endpoints = [
    { method: 'GET' as const, url: '/api/v1/student/mistakes' },
    { method: 'GET' as const, url: '/api/v1/student/mistakes/fake-q-id/solution' },
    { method: 'PATCH' as const, url: '/api/v1/student/mistakes/fake-q-id', payload: { is_resolved: true } },
    { method: 'POST' as const, url: '/api/v1/student/mistakes/fake-q-id/retry', payload: { value: 'A' } },
  ];

  for (const ep of endpoints) {
    const unauthRes = await app.inject(ep);
    assert.equal(unauthRes.statusCode, 401);

    const adminRes = await app.inject({
      ...ep,
      headers: { cookie: adminCookie },
    });
    assert.equal(adminRes.statusCode, 401);
  }
});

test('student mistakes lifecycle: pre-submit isolation, no secret leak, skipped/partial flags, filters, cross-student isolation, reopen on re-miss, anti-oracle 409, and immutable retry grading', async () => {
  const { db } = await import('../src/db/index.js');
  const { attemptAnswers, examAttempts, questions } = await import('../src/db/schema.js');

  // Create published exam 1 (grade 10, practice)
  const exam1Res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Đề luyện tập Nguyên tử & Liên kết',
      grade_id: 10,
      chapter_id: chapter10Id,
      category: 'practice',
      duration_minutes: 30,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 2,
          content_json: {
            prompt_md: 'Số hiệu nguyên tử của Oxygen là bao nhiêu?',
            options: [
              { id: 'A', text_md: '7' },
              { id: 'B', text_md: '8' },
              { id: 'C', text_md: '9' },
              { id: 'D', text_md: '16' },
            ],
          },
          answer_key_json: { correct_option: 'B' },
          explanation_md: 'Nguyên tố Oxygen ($\\ce{O}$) có $Z = 8$.',
        },
        {
          type: 'true_false_4',
          difficulty: 'medium',
          points: 4,
          content_json: {
            prompt_md: 'Xét phân tử $\\ce{H2O}$:',
            statements: [
              { id: 'a', text_md: 'Có liên kết cộng hóa trị phân cực.' },
              { id: 'b', text_md: 'Là phân tử không phân cực.' },
              { id: 'c', text_md: 'Tạo được liên kết hydrogen.' },
              { id: 'd', text_md: 'Phân tử khối bằng 18 amu.' },
            ],
          },
          answer_key_json: {
            answers: { a: true, b: false, c: true, d: true },
          },
          explanation_md: 'Nước là phân tử phân cực nên mệnh đề b sai.',
        },
        {
          type: 'short_calc',
          difficulty: 'hard',
          points: 2,
          content_json: {
            prompt_md: 'Tính khối lượng mol của khí $\\ce{H2}$ cộng thêm $0,5$ g (nhập 2,5):',
            unit: 'g',
          },
          answer_key_json: {
            expected_value: 2.5,
            tolerance: 0.01,
          },
          explanation_md: 'Kết quả chuẩn là $2,5$ g.',
        },
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 2,
          content_json: {
            prompt_md: 'Ký hiệu hóa học của Carbon là gì?',
            options: [
              { id: 'A', text_md: 'C' },
              { id: 'B', text_md: 'Ca' },
              { id: 'C', text_md: 'Cl' },
              { id: 'D', text_md: 'Cu' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
          explanation_md: 'Carbon ký hiệu là C.',
        },
      ],
    },
  });
  assert.equal(exam1Res.statusCode, 201);
  const exam1 = exam1Res.json().data;
  const [qMcq, qTf, qCalc, qCorrect] = exam1.questions;

  // Tag qCalc with an explicit topic to verify tag-first topic resolution
  db.update(questions)
    .set({ tags: ['Tính toán Mol'] })
    .where(eq(questions.id, qCalc.id))
    .run();

  // Create published exam 2 (grade 11) to test grade/chapter/topic filtering
  const exam2Res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Đề kiểm tra Cân bằng hóa học',
      grade_id: 11,
      chapter_id: chapter11Id,
      category: 'chapter_test',
      duration_minutes: 20,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'expert',
          points: 10,
          content_json: {
            prompt_md: 'Hằng số cân bằng $K_C$ phụ thuộc vào yếu tố nào?',
            options: [
              { id: 'A', text_md: 'Nhiệt độ' },
              { id: 'B', text_md: 'Nồng độ' },
              { id: 'C', text_md: 'Áp suất' },
              { id: 'D', text_md: 'Chất xúc tác' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
          explanation_md: '$K_C$ chỉ phụ thuộc vào bản chất phản ứng và nhiệt độ.',
        },
      ],
    },
  });
  assert.equal(exam2Res.statusCode, 201);
  const exam2 = exam2Res.json().data;
  const qGrade11 = exam2.questions[0];

  // Student 1 starts attempt 1 on exam 1 (still in_progress)
  const start1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam1.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start1Res.statusCode, 201);
  const att1Id = start1Res.json().data.attempt_id;

  // Save wrong draft answers while in_progress -> MUST NOT appear in GET /mistakes before submit
  const draftRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/attempts/${att1Id}/draft`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: {
        [qMcq.id]: 'A',
        [qTf.id]: { a: true, b: true, c: true, d: false },
      },
    },
  });
  assert.equal(draftRes.statusCode, 200);

  const beforeSubmitMistakes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes',
    headers: { cookie: student1Cookie },
  });
  assert.equal(beforeSubmitMistakes.statusCode, 200);
  assert.equal(beforeSubmitMistakes.json().data.items.length, 0);
  assert.equal(beforeSubmitMistakes.json().data.summary.total_saved, 0);

  // Submit attempt 1:
  // - qMcq: skipped (null) -> is_correct=false, was_skipped=true, is_partial=false
  // - qTf: partial (a=true, b=false, c=false, d=false -> 2/4 = +1 pt) -> is_correct=false, was_skipped=false, is_partial=true
  // - qCalc: wrong ('99') -> is_correct=false, was_skipped=false, is_partial=false
  // - qCorrect: correct ('A') -> NOT in mistakes
  const submit1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${att1Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: qMcq.id, value: null },
        { question_id: qTf.id, value: { a: true, b: false, c: false, d: false } },
        { question_id: qCalc.id, value: '99' },
        { question_id: qCorrect.id, value: 'A' },
      ],
    },
  });
  assert.equal(submit1Res.statusCode, 200);
  const origScore = submit1Res.json().data.score;
  assert.equal(origScore, 3); // 0 + 1 + 0 + 2

  // Also submit a wrong attempt on exam 2 (grade 11)
  const startExam2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam2.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(startExam2Res.statusCode, 201);
  const attExam2Id = startExam2Res.json().data.attempt_id;

  const submitExam2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attExam2Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [{ question_id: qGrade11.id, value: 'D' }],
    },
  });
  assert.equal(submitExam2Res.statusCode, 200);

  // Fetch GET /mistakes for Student 1
  const listRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes',
    headers: { cookie: student1Cookie },
  });
  assert.equal(listRes.statusCode, 200);
  const listData = listRes.json().data;
  assert.equal(listData.items.length, 4);
  assert.equal(listData.summary.total_saved, 4);
  assert.equal(listData.summary.resolved_count, 0);
  assert.equal(listData.summary.unresolved_count, 4);
  assert.equal(listData.summary.improvement_rate, 0);

  // Verify NO answer_key_json or explanation_md ever leaks in GET /mistakes
  const rawListText = listRes.body;
  assert.equal(rawListText.includes('answer_key_json'), false);
  assert.equal(rawListText.includes('explanation_md'), false);
  for (const item of listData.items) {
    assert.equal('answer_key_json' in item, false);
    assert.equal('explanation_md' in item, false);
    assert.equal(item.in_active_attempt, false);
  }

  // Verify skipped & partial flags and topic fallback
  const mcqMistake = listData.items.find((i: { question_id: string }) => i.question_id === qMcq.id);
  const tfMistake = listData.items.find((i: { question_id: string }) => i.question_id === qTf.id);
  const calcMistake = listData.items.find((i: { question_id: string }) => i.question_id === qCalc.id);
  const g11Mistake = listData.items.find((i: { question_id: string }) => i.question_id === qGrade11.id);

  assert.equal(mcqMistake.was_skipped, true);
  assert.equal(mcqMistake.is_partial, false);
  assert.equal(mcqMistake.wrong_count, 1);
  assert.equal(mcqMistake.topic, 'Cấu tạo nguyên tử');

  assert.equal(tfMistake.was_skipped, false);
  assert.equal(tfMistake.is_partial, true);
  assert.equal(tfMistake.wrong_count, 1);

  assert.equal(calcMistake.was_skipped, false);
  assert.equal(calcMistake.is_partial, false);
  assert.equal(calcMistake.topic, 'Tính toán Mol');
  assert.equal(calcMistake.latest_submitted_value, '99');

  assert.equal(g11Mistake.grade_id, 11);
  assert.equal(g11Mistake.difficulty, 'expert');

  // Verify query filters keep summary unfiltered
  const filterGrade11 = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes?grade=11&difficulty=expert',
    headers: { cookie: student1Cookie },
  });
  assert.equal(filterGrade11.statusCode, 200);
  assert.equal(filterGrade11.json().data.items.length, 1);
  assert.equal(filterGrade11.json().data.items[0].question_id, qGrade11.id);
  assert.equal(filterGrade11.json().data.summary.total_saved, 4);

  const filterSearch = await app.inject({
    method: 'GET',
    url: `/api/v1/student/mistakes?topic=${encodeURIComponent('Tính toán Mol')}&search=kh%E1%BB%91i%20l%C6%B0%E1%BB%A3ng`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(filterSearch.statusCode, 200);
  assert.equal(filterSearch.json().data.items.length, 1);
  assert.equal(filterSearch.json().data.items[0].question_id, qCalc.id);

  // Cross-student isolation: Student 2 sees 0 mistakes and gets 404 on Student 1's questions
  const stu2List = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes',
    headers: { cookie: student2Cookie },
  });
  assert.equal(stu2List.statusCode, 200);
  assert.equal(stu2List.json().data.items.length, 0);

  assert.equal(
    (await app.inject({
      method: 'GET',
      url: `/api/v1/student/mistakes/${qMcq.id}/solution`,
      headers: { cookie: student2Cookie },
    })).statusCode,
    404,
  );
  assert.equal(
    (await app.inject({
      method: 'PATCH',
      url: `/api/v1/student/mistakes/${qMcq.id}`,
      headers: { cookie: student2Cookie },
      payload: { is_resolved: true },
    })).statusCode,
    404,
  );
  assert.equal(
    (await app.inject({
      method: 'POST',
      url: `/api/v1/student/mistakes/${qMcq.id}/retry`,
      headers: { cookie: student2Cookie },
      payload: { value: 'B' },
    })).statusCode,
    404,
  );

  // Student 1 marks qMcq as resolved
  const resolveRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/mistakes/${qMcq.id}`,
    headers: { cookie: student1Cookie },
    payload: { is_resolved: true },
  });
  assert.equal(resolveRes.statusCode, 200);
  assert.equal(resolveRes.json().data.is_resolved, true);
  assert.ok(resolveRes.json().data.resolved_at);

  const afterResolveList = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes?status=resolved',
    headers: { cookie: student1Cookie },
  });
  assert.equal(afterResolveList.statusCode, 200);
  assert.equal(afterResolveList.json().data.items.length, 1);
  assert.equal(afterResolveList.json().data.items[0].question_id, qMcq.id);
  assert.equal(afterResolveList.json().data.summary.resolved_count, 1);
  assert.equal(afterResolveList.json().data.summary.unresolved_count, 3);
  assert.equal(afterResolveList.json().data.summary.improvement_rate, 25);

  // Wait briefly so the new wrong submission timestamp is strictly > resolved_at
  await sleep(15);

  // Anti-oracle test: Student 1 starts attempt 2 on exam 1 (active in_progress)
  const start2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam1.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start2Res.statusCode, 201);
  const att2Id = start2Res.json().data.attempt_id;

  // During active attempt, in_active_attempt=true for exam1 questions, false for exam2 questions
  const duringActiveList = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes',
    headers: { cookie: student1Cookie },
  });
  const activeMcq = duringActiveList.json().data.items.find((i: { question_id: string }) => i.question_id === qMcq.id);
  const activeG11 = duringActiveList.json().data.items.find((i: { question_id: string }) => i.question_id === qGrade11.id);
  assert.equal(activeMcq.in_active_attempt, true);
  assert.equal(activeG11.in_active_attempt, false);

  // /solution and /retry MUST return 409 ACTIVE_ATTEMPT_IN_PROGRESS while attempt 2 is active
  const blockedSolutionRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/mistakes/${qMcq.id}/solution`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(blockedSolutionRes.statusCode, 409);
  assert.equal(blockedSolutionRes.json().error.code, 'ACTIVE_ATTEMPT_IN_PROGRESS');

  const blockedRetryRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/mistakes/${qMcq.id}/retry`,
    headers: { cookie: student1Cookie },
    payload: { value: 'B' },
  });
  assert.equal(blockedRetryRes.statusCode, 409);
  assert.equal(blockedRetryRes.json().error.code, 'ACTIVE_ATTEMPT_IN_PROGRESS');

  // Submit attempt 2 with qMcq wrong again ('D') and qTf skipped ({}) -> qMcq MUST auto-reopen & increment wrong_count!
  const submit2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${att2Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: qMcq.id, value: 'D' },
        { question_id: qTf.id, value: {} },
        { question_id: qCalc.id, value: '2,5' }, // right this time, does not erase historical mistake
        { question_id: qCorrect.id, value: 'A' },
      ],
    },
  });
  assert.equal(submit2Res.statusCode, 200);

  const reopenedList = await app.inject({
    method: 'GET',
    url: '/api/v1/student/mistakes',
    headers: { cookie: student1Cookie },
  });
  const reopenedMcq = reopenedList.json().data.items.find((i: { question_id: string }) => i.question_id === qMcq.id);
  const updatedTf = reopenedList.json().data.items.find((i: { question_id: string }) => i.question_id === qTf.id);

  assert.equal(reopenedMcq.is_resolved, false); // automatically reopened!
  assert.equal(reopenedMcq.wrong_count, 2);
  assert.equal(reopenedMcq.latest_submitted_value, 'D');
  assert.equal(reopenedMcq.was_skipped, false);
  assert.equal(reopenedMcq.latest_attempt_id, att2Id);
  assert.equal(reopenedMcq.in_active_attempt, false);

  assert.equal(updatedTf.wrong_count, 2);
  assert.equal(updatedTf.was_skipped, true);
  assert.equal(updatedTf.is_partial, false);

  // Authorized /solution now succeeds after submit
  const solutionRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/mistakes/${qMcq.id}/solution`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(solutionRes.statusCode, 200);
  assert.deepEqual(solutionRes.json().data.answer_key_json, { correct_option: 'B' });
  assert.ok(solutionRes.json().data.explanation_md.includes('Z = 8'));

  // Retry tests:
  // 1) MCQ wrong then correct (lowercase 'b')
  const retryMcqWrong = await app.inject({
    method: 'POST',
    url: `/api/v1/student/mistakes/${qMcq.id}/retry`,
    headers: { cookie: student1Cookie },
    payload: { value: 'C' },
  });
  assert.equal(retryMcqWrong.statusCode, 200);
  assert.equal(retryMcqWrong.json().data.is_correct, false);
  assert.equal(retryMcqWrong.json().data.retry_count, 1);
  assert.equal(retryMcqWrong.json().data.correct_retry_count, 0);

  const retryMcqRight = await app.inject({
    method: 'POST',
    url: `/api/v1/student/mistakes/${qMcq.id}/retry`,
    headers: { cookie: student1Cookie },
    payload: { value: 'b' },
  });
  assert.equal(retryMcqRight.statusCode, 200);
  assert.equal(retryMcqRight.json().data.is_correct, true);
  assert.equal(retryMcqRight.json().data.retry_count, 2);
  assert.equal(retryMcqRight.json().data.correct_retry_count, 1);
  assert.deepEqual(retryMcqRight.json().data.answer_key_json, { correct_option: 'B' });
  assert.ok(retryMcqRight.json().data.explanation_md);

  // 2) True/False 4 strict boolean check
  const retryTfNonBool = await app.inject({
    method: 'POST',
    url: `/api/v1/student/mistakes/${qTf.id}/retry`,
    headers: { cookie: student1Cookie },
    payload: { value: { a: true, b: 'false', c: true, d: true } },
  });
  assert.equal(retryTfNonBool.statusCode, 400);

  const retryTfRight = await app.inject({
    method: 'POST',
    url: `/api/v1/student/mistakes/${qTf.id}/retry`,
    headers: { cookie: student1Cookie },
    payload: { value: { a: true, b: false, c: true, d: true } },
  });
  assert.equal(retryTfRight.statusCode, 200);
  assert.equal(retryTfRight.json().data.is_correct, true);
  assert.equal(retryTfRight.json().data.retry_count, 1);
  assert.equal(retryTfRight.json().data.correct_retry_count, 1);

  // 3) Short calc comma decimal ("2,5")
  const retryCalcComma = await app.inject({
    method: 'POST',
    url: `/api/v1/student/mistakes/${qCalc.id}/retry`,
    headers: { cookie: student1Cookie },
    payload: { value: '2,5' },
  });
  assert.equal(retryCalcComma.statusCode, 200);
  assert.equal(retryCalcComma.json().data.is_correct, true);
  assert.equal(retryCalcComma.json().data.retry_count, 1);
  assert.equal(retryCalcComma.json().data.correct_retry_count, 1);

  // Verify original exam_attempts.score and attempt_answers.is_correct remain COMPLETELY UNCHANGED!
  const [att1Db] = await db
    .select({ score: examAttempts.score, correctCount: examAttempts.correctCount })
    .from(examAttempts)
    .where(eq(examAttempts.id, att1Id));
  assert.equal(att1Db?.score, origScore);
  assert.equal(att1Db?.correctCount, 1);

  const [ansMcqDb] = await db
    .select({ isCorrect: attemptAnswers.isCorrect, earnedPoints: attemptAnswers.earnedPoints })
    .from(attemptAnswers)
    .where(and(eq(attemptAnswers.attemptId, att1Id), eq(attemptAnswers.questionId, qMcq.id)));
  assert.equal(ansMcqDb?.isCorrect, false);
  assert.equal(ansMcqDb?.earnedPoints, 0);

  const [ansCalcDb] = await db
    .select({ isCorrect: attemptAnswers.isCorrect, earnedPoints: attemptAnswers.earnedPoints })
    .from(attemptAnswers)
    .where(and(eq(attemptAnswers.attemptId, att1Id), eq(attemptAnswers.questionId, qCalc.id)));
  assert.equal(ansCalcDb?.isCorrect, false);
  assert.equal(ansCalcDb?.earnedPoints, 0);
});
