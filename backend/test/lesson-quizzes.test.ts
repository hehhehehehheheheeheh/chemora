import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '30';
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
let teacherACookie = '';
let teacherBCookie = '';
let studentCookie = '';

let chapterA10Id = '';
let chapterA11Id = '';

let validQuizA10Id = ''; // Teacher A, grade 10, practice, published, 4 questions
let validQuizA10FiveQId = ''; // Teacher A, grade 10, practice, published, 5 questions
let validQuizA11Id = ''; // Teacher A, grade 11, practice, published, 3 questions
let draftQuizA10Id = ''; // Teacher A, grade 10, practice, draft, 4 questions
let tooFewQuizA10Id = ''; // Teacher A, grade 10, practice, published, 2 questions
let tooManyQuizA10Id = ''; // Teacher A, grade 10, practice, published, 6 questions
let chapterTestA10Id = ''; // Teacher A, grade 10, chapter_test, published, 4 questions
let semesterA10Id = ''; // Teacher A, grade 10, semester, published, 4 questions
let teacherBQuiz10Id = ''; // Teacher B, grade 10, practice, published, 4 questions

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

function makeMcqQuestions(count: number, prefix: string) {
  return Array.from({ length: count }, (_, idx) => ({
    type: 'mcq' as const,
    difficulty: 'easy' as const,
    points: 1,
    topic: 'Nguyên tử',
    explanation_md: `SECRET_EXPLANATION_${prefix}_${idx + 1}: Đáp án đúng là A.`,
    content_json: {
      prompt_md: `${prefix} - Câu ${idx + 1}: Hạt mang điện dương là gì?`,
      options: [
        { id: 'A', text_md: 'Proton' },
        { id: 'B', text_md: 'Neutron' },
        { id: 'C', text_md: 'Electron' },
        { id: 'D', text_md: 'Photon' },
      ],
    },
    answer_key_json: {
      correct_option: 'A',
    },
  }));
}

async function createExamViaApi(
  cookie: string,
  input: {
    title: string;
    grade_id: 10 | 11 | 12;
    category: 'practice' | 'chapter_test' | 'semester' | 'thpt_mock';
    questionCount: number;
    is_published: boolean;
  },
): Promise<string> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie },
    payload: {
      title: input.title,
      grade_id: input.grade_id,
      category: input.category,
      duration_minutes: 10,
      shuffle_questions: false,
      is_published: input.is_published,
      questions: makeMcqQuestions(input.questionCount, input.title),
    },
  });
  assert.equal(res.statusCode, 201, `Failed creating exam ${input.title}: ${res.body}`);
  return res.json().data.id as string;
}

before(async () => {
  const [
    { buildApp },
    { db, closeDb },
    { grades, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  for (const g of [
    { id: 10, name: 'Hóa học 10', slug: 'hoa-10', colorToken: 'grade-10' },
    { id: 11, name: 'Hóa học 11', slug: 'hoa-11', colorToken: 'grade-11' },
    { id: 12, name: 'Hóa học 12', slug: 'hoa-12', colorToken: 'grade-12' },
  ]) {
    await db.insert(grades).values(g).onConflictDoNothing();
  }

  await db.insert(teachers).values([
    {
      email: 'owner-lq@test.local',
      username: 'owner_lq',
      passwordHash: await hashPassword('OwnerLq#2026'),
      fullName: 'Owner Quiz Test',
      role: 'owner',
      isActive: true,
    },
    {
      email: 'teacher-a-lq@test.local',
      username: 'teacher_a_lq',
      passwordHash: await hashPassword('TeacherALq#2026'),
      fullName: 'Cô Lan Hóa học',
      role: 'admin',
      isActive: true,
    },
    {
      email: 'teacher-b-lq@test.local',
      username: 'teacher_b_lq',
      passwordHash: await hashPassword('TeacherBLq#2026'),
      fullName: 'Thầy Nam Hóa học',
      role: 'admin',
      isActive: true,
    },
  ]);

  await db.insert(students).values({
    email: 'student-lq@test.local',
    username: 'student_lq',
    passwordHash: await hashPassword('StudentLq#2026'),
    fullName: 'Lê Minh Học Sinh',
    gradeId: 10,
    isActive: true,
  });

  app = await buildApp();
  await app.ready();

  ownerCookie = await loginCookie('owner_lq', 'OwnerLq#2026', 'chemora_admin_session', '10.42.0.1');
  teacherACookie = await loginCookie(
    'teacher_a_lq',
    'TeacherALq#2026',
    'chemora_admin_session',
    '10.42.0.2',
  );
  teacherBCookie = await loginCookie(
    'teacher_b_lq',
    'TeacherBLq#2026',
    'chemora_admin_session',
    '10.42.0.3',
  );
  studentCookie = await loginCookie(
    'student_lq',
    'StudentLq#2026',
    'chemora_student_session',
    '10.42.0.4',
  );

  // Create published chapters for Teacher A (Grade 10 and Grade 11)
  const ch10Res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: teacherACookie },
    payload: {
      grade_id: 10,
      order_index: 1,
      symbol: 'At',
      title: 'Cấu tạo nguyên tử',
      is_published: true,
    },
  });
  assert.equal(ch10Res.statusCode, 201);
  chapterA10Id = ch10Res.json().data.id as string;

  const ch11Res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: teacherACookie },
    payload: {
      grade_id: 11,
      order_index: 1,
      symbol: 'Eq',
      title: 'Cân bằng hóa học',
      is_published: true,
    },
  });
  assert.equal(ch11Res.statusCode, 201);
  chapterA11Id = ch11Res.json().data.id as string;

  // Create exams covering all candidate / rejection scenarios
  validQuizA10Id = await createExamViaApi(teacherACookie, {
    title: 'Quiz nhanh 4 câu Hóa 10',
    grade_id: 10,
    category: 'practice',
    questionCount: 4,
    is_published: true,
  });
  validQuizA10FiveQId = await createExamViaApi(teacherACookie, {
    title: 'Quiz nhanh 5 câu Hóa 10',
    grade_id: 10,
    category: 'practice',
    questionCount: 5,
    is_published: true,
  });
  validQuizA11Id = await createExamViaApi(teacherACookie, {
    title: 'Quiz nhanh 3 câu Hóa 11',
    grade_id: 11,
    category: 'practice',
    questionCount: 3,
    is_published: true,
  });
  draftQuizA10Id = await createExamViaApi(teacherACookie, {
    title: 'Quiz nháp 4 câu Hóa 10',
    grade_id: 10,
    category: 'practice',
    questionCount: 4,
    is_published: false,
  });
  tooFewQuizA10Id = await createExamViaApi(teacherACookie, {
    title: 'Quiz chỉ 2 câu Hóa 10',
    grade_id: 10,
    category: 'practice',
    questionCount: 2,
    is_published: true,
  });
  tooManyQuizA10Id = await createExamViaApi(teacherACookie, {
    title: 'Quiz quá dài 6 câu Hóa 10',
    grade_id: 10,
    category: 'practice',
    questionCount: 6,
    is_published: true,
  });
  chapterTestA10Id = await createExamViaApi(teacherACookie, {
    title: 'Kiểm tra chương 4 câu Hóa 10',
    grade_id: 10,
    category: 'chapter_test',
    questionCount: 4,
    is_published: true,
  });
  semesterA10Id = await createExamViaApi(teacherACookie, {
    title: 'Đề học kỳ 4 câu Hóa 10',
    grade_id: 10,
    category: 'semester',
    questionCount: 4,
    is_published: true,
  });
  teacherBQuiz10Id = await createExamViaApi(teacherBCookie, {
    title: 'Quiz 4 câu của Thầy Nam',
    grade_id: 10,
    category: 'practice',
    questionCount: 4,
    is_published: true,
  });
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('GET /admin/lessons/quiz-candidates enforces role guard and returns only own published practice exams with 3..5 questions', async () => {
  const ownerRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/lessons/quiz-candidates',
    headers: { cookie: ownerCookie },
  });
  assert.equal(ownerRes.statusCode, 403);

  const allRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/lessons/quiz-candidates',
    headers: { cookie: teacherACookie },
  });
  assert.equal(allRes.statusCode, 200);
  const allCandidates = allRes.json().data as Array<{
    id: string;
    title: string;
    grade_id: number;
    chapter_id: string | null;
    duration_minutes: number;
    question_count: number;
  }>;
  const allIds = new Set(allCandidates.map((c) => c.id));
  assert.deepEqual(allIds, new Set([validQuizA10Id, validQuizA10FiveQId, validQuizA11Id]));

  // Excluded checks
  assert.equal(allIds.has(draftQuizA10Id), false);
  assert.equal(allIds.has(tooFewQuizA10Id), false);
  assert.equal(allIds.has(tooManyQuizA10Id), false);
  assert.equal(allIds.has(chapterTestA10Id), false);
  assert.equal(allIds.has(semesterA10Id), false);
  assert.equal(allIds.has(teacherBQuiz10Id), false);

  // Filter by grade=10
  const grade10Res = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/lessons/quiz-candidates?grade=10',
    headers: { cookie: teacherACookie },
  });
  assert.equal(grade10Res.statusCode, 200);
  const grade10Ids = new Set(
    (grade10Res.json().data as Array<{ id: string }>).map((c) => c.id),
  );
  assert.deepEqual(grade10Ids, new Set([validQuizA10Id, validQuizA10FiveQId]));

  // Verify candidate shape
  const fourQ = (
    grade10Res.json().data as Array<{
      id: string;
      title: string;
      grade_id: number;
      chapter_id: string | null;
      duration_minutes: number;
      question_count: number;
    }>
  ).find((c) => c.id === validQuizA10Id);
  assert.ok(fourQ);
  assert.equal(fourQ.question_count, 4);
  assert.equal(fourQ.grade_id, 10);
  assert.equal(fourQ.duration_minutes, 10);
});

test('linking invalid end_quiz_exam_id is rejected with 400 VALIDATION_ERROR', async () => {
  const invalidCases: Array<{ label: string; examId: string }> = [
    { label: 'Teacher B exam', examId: teacherBQuiz10Id },
    { label: 'draft exam', examId: draftQuizA10Id },
    { label: 'wrong grade exam (grade 11 for grade 10 lesson)', examId: validQuizA11Id },
    { label: 'chapter_test exam', examId: chapterTestA10Id },
    { label: 'semester exam', examId: semesterA10Id },
    { label: 'exam with 2 questions (< 3)', examId: tooFewQuizA10Id },
    { label: 'exam with 6 questions (> 5)', examId: tooManyQuizA10Id },
    { label: 'non-existent exam id', examId: 'non-existent-exam-id' },
  ];

  for (const tc of invalidCases) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/lessons',
      headers: { cookie: teacherACookie },
      payload: {
        chapter_id: chapterA10Id,
        order_index: 1,
        title: `Bài kiểm tra lỗi - ${tc.label}`,
        content_md: 'Nội dung thử nghiệm',
        is_published: true,
        end_quiz_exam_id: tc.examId,
      },
    });
    assert.equal(res.statusCode, 400, `Expected 400 for ${tc.label}, got ${res.statusCode}`);
    assert.equal(res.json().error.code, 'VALIDATION_ERROR');
  }
});

test('linking valid end quiz, safe student view, unpublish hiding, grade change cleanup, and full student attempt flow', async () => {
  // 1. Create published grade 10 lesson linked to valid 4-question published practice exam
  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: teacherACookie },
    payload: {
      chapter_id: chapterA10Id,
      order_index: 1,
      title: 'Bài 1: Thành phần của nguyên tử',
      slug: 'bai-1-thanh-phan-nguyen-tu-lq',
      content_md: '## Thành phần nguyên tử\n\nGồm proton, neutron và electron.',
      estimated_minutes: 15,
      is_published: true,
      end_quiz_exam_id: validQuizA10Id,
    },
  });
  assert.equal(createRes.statusCode, 201);
  const createdLesson = createRes.json().data;
  assert.equal(createdLesson.end_quiz_exam_id, validQuizA10Id);
  assert.equal(createdLesson.end_quiz_exam_title, 'Quiz nhanh 4 câu Hóa 10');

  // Verify GET /admin/lessons/:id returns end_quiz_exam_id and title
  const detailAdminRes = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/lessons/${createdLesson.id}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(detailAdminRes.statusCode, 200);
  assert.equal(detailAdminRes.json().data.end_quiz_exam_id, validQuizA10Id);
  assert.equal(detailAdminRes.json().data.end_quiz_exam_title, 'Quiz nhanh 4 câu Hóa 10');

  // PUT without end_quiz_exam_id preserves existing link
  const keepLinkRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/lessons/${createdLesson.id}`,
    headers: { cookie: teacherACookie },
    payload: {
      summary: 'Cập nhật tóm tắt không đụng quiz',
    },
  });
  assert.equal(keepLinkRes.statusCode, 200);
  assert.equal(keepLinkRes.json().data.end_quiz_exam_id, validQuizA10Id);

  // 2. Student reads lesson -> sees safe end_quiz metadata with NO answer keys or explanations
  const studentLessonRes1 = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/bai-1-thanh-phan-nguyen-tu-lq',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentLessonRes1.statusCode, 200);
  assert.equal(studentLessonRes1.body.includes('answer_key_json'), false);
  assert.equal(studentLessonRes1.body.includes('correct_option'), false);
  assert.equal(studentLessonRes1.body.includes('explanation_md'), false);
  assert.equal(studentLessonRes1.body.includes('SECRET_EXPLANATION'), false);

  const studentLesson1 = studentLessonRes1.json().data;
  assert.deepEqual(studentLesson1.end_quiz, {
    exam_id: validQuizA10Id,
    title: 'Quiz nhanh 4 câu Hóa 10',
    duration_minutes: 10,
    question_count: 4,
    latest_attempt: null,
  });

  // 3. Teacher A unpublishes the linked exam -> student lesson immediately returns end_quiz: null
  const unpubRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/exams/${validQuizA10Id}/publish`,
    headers: { cookie: teacherACookie },
    payload: { is_published: false },
  });
  assert.equal(unpubRes.statusCode, 200);

  const studentLessonHidden = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/bai-1-thanh-phan-nguyen-tu-lq',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentLessonHidden.statusCode, 200);
  assert.equal(studentLessonHidden.json().data.end_quiz, null);

  // Re-publish exam -> end_quiz reappears
  const repubRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/exams/${validQuizA10Id}/publish`,
    headers: { cookie: teacherACookie },
    payload: { is_published: true },
  });
  assert.equal(repubRes.statusCode, 200);

  // 4. Student launches the linked quiz via POST /student/exams/:examId/attempts
  const startRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${validQuizA10Id}/attempts`,
    headers: { cookie: studentCookie },
    payload: {},
  });
  assert.equal(startRes.statusCode, 201);
  // Pre-submission payload MUST NOT leak answer keys or explanations
  assert.equal(startRes.body.includes('answer_key_json'), false);
  assert.equal(startRes.body.includes('correct_option'), false);
  assert.equal(startRes.body.includes('SECRET_EXPLANATION'), false);

  const startedAttempt = startRes.json().data as {
    attempt_id: string;
    questions: Array<{ id: string }>;
  };
  assert.equal(startedAttempt.questions.length, 4);

  // While in progress, lesson detail shows latest_attempt with status='in_progress'
  const lessonInProgressRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/bai-1-thanh-phan-nguyen-tu-lq',
    headers: { cookie: studentCookie },
  });
  assert.equal(lessonInProgressRes.statusCode, 200);
  assert.equal(lessonInProgressRes.json().data.end_quiz.latest_attempt.attempt_id, startedAttempt.attempt_id);
  assert.equal(lessonInProgressRes.json().data.end_quiz.latest_attempt.status, 'in_progress');
  assert.equal(lessonInProgressRes.json().data.end_quiz.latest_attempt.score, null);

  // Before submission, result endpoint must forbid access and never leak answers
  const preResultRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/attempts/${startedAttempt.attempt_id}/result`,
    headers: { cookie: studentCookie },
  });
  assert.equal(preResultRes.statusCode, 403);
  assert.equal(preResultRes.body.includes('SECRET_EXPLANATION'), false);
  assert.equal(preResultRes.body.includes('answer_key_json'), false);

  // 5. Student submits 3 right (A) and 1 wrong (B) -> score 3 / 4
  const submitRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${startedAttempt.attempt_id}/submit`,
    headers: { cookie: studentCookie },
    payload: {
      answers: startedAttempt.questions.map((q, idx) => ({
        question_id: q.id,
        value: idx < 3 ? 'A' : 'B',
      })),
    },
  });
  assert.equal(submitRes.statusCode, 200);
  const submitData = submitRes.json().data;
  assert.equal(submitData.score, 3);
  assert.equal(submitData.max_score, 4);
  // Answers and explanations are unlocked after submission
  assert.ok(submitData.results.every((r: { answer_key_json?: unknown }) => Boolean(r.answer_key_json)));
  assert.ok(submitRes.body.includes('SECRET_EXPLANATION'));

  // 6. Lesson detail now reflects submitted latest_attempt with score 3 / 4 (still no secret keys)
  const lessonAfterSubmitRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/bai-1-thanh-phan-nguyen-tu-lq',
    headers: { cookie: studentCookie },
  });
  assert.equal(lessonAfterSubmitRes.statusCode, 200);
  assert.equal(lessonAfterSubmitRes.body.includes('answer_key_json'), false);
  assert.equal(lessonAfterSubmitRes.body.includes('SECRET_EXPLANATION'), false);

  const afterQuiz = lessonAfterSubmitRes.json().data.end_quiz;
  assert.equal(afterQuiz.exam_id, validQuizA10Id);
  assert.equal(afterQuiz.latest_attempt.attempt_id, startedAttempt.attempt_id);
  assert.equal(afterQuiz.latest_attempt.status, 'submitted');
  assert.equal(afterQuiz.latest_attempt.score, 3);
  assert.equal(afterQuiz.latest_attempt.max_score, 4);
  assert.ok(typeof afterQuiz.latest_attempt.submitted_at === 'string');

  // 7. Moving lesson to grade 11 chapter clears incompatible grade 10 quiz automatically when end_quiz_exam_id is omitted
  const moveGradeRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/lessons/${createdLesson.id}`,
    headers: { cookie: teacherACookie },
    payload: {
      chapter_id: chapterA11Id,
    },
  });
  assert.equal(moveGradeRes.statusCode, 200);
  assert.equal(moveGradeRes.json().data.grade_id, 11);
  assert.equal(moveGradeRes.json().data.end_quiz_exam_id, null);

  // Linking valid grade 11 quiz succeeds, then setting end_quiz_exam_id: null clears it
  const relink11Res = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/lessons/${createdLesson.id}`,
    headers: { cookie: teacherACookie },
    payload: {
      end_quiz_exam_id: validQuizA11Id,
    },
  });
  assert.equal(relink11Res.statusCode, 200);
  assert.equal(relink11Res.json().data.end_quiz_exam_id, validQuizA11Id);

  const unlinkRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/lessons/${createdLesson.id}`,
    headers: { cookie: teacherACookie },
    payload: {
      end_quiz_exam_id: null,
    },
  });
  assert.equal(unlinkRes.statusCode, 200);
  assert.equal(unlinkRes.json().data.end_quiz_exam_id, null);
  assert.equal(unlinkRes.json().data.end_quiz_exam_title, null);
});

test('stale republished quiz link (category changed or question count outside 3-5) is hidden on student lesson read', async () => {
  // Create a fresh published 4-question practice quiz + published lesson in grade 10
  const freshQuizId = await createExamViaApi(teacherACookie, {
    title: 'Quiz sẽ bị chỉnh sửa',
    grade_id: 10,
    category: 'practice',
    questionCount: 4,
    is_published: true,
  });

  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: teacherACookie },
    payload: {
      chapter_id: chapterA10Id,
      order_index: 9,
      title: 'Bài kiểm chứng quiz cũ',
      slug: 'bai-kiem-chung-quiz-cu',
      content_md: '# Nội dung bài kiểm chứng',
      is_published: true,
      end_quiz_exam_id: freshQuizId,
    },
  });
  assert.equal(createRes.statusCode, 201);

  // Confirm visible while valid
  const beforeRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/bai-kiem-chung-quiz-cu',
    headers: { cookie: studentCookie },
  });
  assert.equal(beforeRes.statusCode, 200);
  assert.equal(beforeRes.json().data.end_quiz?.exam_id, freshQuizId);

  // Unpublish, edit to 6 questions (or chapter_test), then republish (no attempts yet so editable)
  const unpubRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/exams/${freshQuizId}/publish`,
    headers: { cookie: teacherACookie },
    payload: { is_published: false },
  });
  assert.equal(unpubRes.statusCode, 200);

  const editRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/exams/${freshQuizId}`,
    headers: { cookie: teacherACookie },
    payload: {
      title: 'Đề đã đổi sang 6 câu kiểm tra chương',
      grade_id: 10,
      category: 'chapter_test',
      duration_minutes: 15,
      is_published: true,
      questions: Array.from({ length: 6 }, (_, i) => ({
        type: 'mcq',
        difficulty: 'easy',
        points: 1,
        content_json: {
          prompt_md: `Câu hỏi ${i + 1}`,
          options: [
            { id: 'A', text_md: 'Đáp án A' },
            { id: 'B', text_md: 'Đáp án B' },
          ],
        },
        answer_key_json: { correct_option: 'A' },
      })),
    },
  });
  assert.equal(editRes.statusCode, 200);

  // Student lesson read MUST hide the now-invalid quiz link
  const afterRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/bai-kiem-chung-quiz-cu',
    headers: { cookie: studentCookie },
  });
  assert.equal(afterRes.statusCode, 200);
  assert.equal(afterRes.json().data.end_quiz, null);
});
