import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { eq } from 'drizzle-orm';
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
let adminId = '';
let adminCookie = '';
let student1Cookie = '';
let student2Cookie = '';

let ch10PublishedId = '';
let ch10StrengthId = '';
let ch11UnpublishedId = '';

let publishedLessonCh10Id = '';
let publishedLessonCh10Slug = '';
let unpublishedLessonCh10Id = '';
let lessonInUnpublishedChapterId = '';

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

function makeMcqQuestion(
  prompt: string,
  difficulty: 'easy' | 'medium' | 'hard' | 'expert',
  correctOption: 'A' | 'B' | 'C' | 'D' = 'A',
  points = 2,
) {
  return {
    type: 'mcq' as const,
    difficulty,
    points,
    content_json: {
      prompt_md: prompt,
      options: [
        { id: 'A', text_md: 'Phương án A' },
        { id: 'B', text_md: 'Phương án B' },
        { id: 'C', text_md: 'Phương án C' },
        { id: 'D', text_md: 'Phương án D' },
      ],
    },
    answer_key_json: { correct_option: correctOption },
    explanation_md: `SECRET_EXPLANATION_FOR_${prompt}`,
  };
}

before(async () => {
  const [
    { buildApp },
    { db, closeDb },
    { chapters, lessons, students, teachers },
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
      email: 'teacher-insights@test.local',
      username: 'teacher_insights',
      passwordHash: await hashPassword('TeacherPass#2026'),
      fullName: 'Thầy Hoàng Quân',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminId = admin!.id;

  const [ch10Pub] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminId,
      orderIndex: 1,
      symbol: 'Ng',
      title: 'Cấu tạo nguyên tử',
      slug: 'cau-tao-nguyen-tu-insights',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  ch10PublishedId = ch10Pub!.id;

  const [ch10Str] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminId,
      orderIndex: 2,
      symbol: 'Lk',
      title: 'Liên kết hóa học',
      slug: 'lien-ket-hoa-hoc-insights',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  ch10StrengthId = ch10Str!.id;

  const [ch11Unpub] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: adminId,
      orderIndex: 1,
      symbol: 'Cb',
      title: 'Cân bằng hóa học',
      slug: 'can-bang-hoa-hoc-insights-draft',
      isPublished: false,
    })
    .returning({ id: chapters.id });
  ch11UnpublishedId = ch11Unpub!.id;

  // Insert lessons:
  // 1. Unpublished lesson in published ch10 (order 1) — MUST be excluded
  const [unpubLesson] = await db
    .insert(lessons)
    .values({
      chapterId: ch10PublishedId,
      instructorId: adminId,
      orderIndex: 1,
      title: 'Bài nháp Cấu tạo nguyên tử',
      slug: 'bai-nhap-cau-tao-nguyen-tu',
      contentMd: '# Nháp',
      isPublished: false,
    })
    .returning({ id: lessons.id });
  unpublishedLessonCh10Id = unpubLesson!.id;

  // 2. Published lesson in published ch10 (order 2) — MUST be selected
  const [pubLesson] = await db
    .insert(lessons)
    .values({
      chapterId: ch10PublishedId,
      instructorId: adminId,
      orderIndex: 2,
      title: 'Bài 2: Thành phần của nguyên tử',
      slug: 'bai-2-thanh-phan-cua-nguyen-tu',
      contentMd: '# Thành phần nguyên tử',
      isPublished: true,
    })
    .returning({ id: lessons.id, slug: lessons.slug });
  publishedLessonCh10Id = pubLesson!.id;
  publishedLessonCh10Slug = pubLesson!.slug;

  // 3. Published lesson inside an UNPUBLISHED chapter (ch11) — MUST be excluded
  const [orphanPubLesson] = await db
    .insert(lessons)
    .values({
      chapterId: ch11UnpublishedId,
      instructorId: adminId,
      orderIndex: 1,
      title: 'Khái niệm cân bằng hóa học',
      slug: 'khai-niem-can-bang-hoa-hoc-hidden',
      contentMd: '# Nội dung ẩn vì chương chưa xuất bản',
      isPublished: true,
    })
    .returning({ id: lessons.id });
  lessonInUnpublishedChapterId = orphanPubLesson!.id;

  await db.insert(students).values([
    {
      email: 'stu1@insights.test',
      username: 'stu_insights_1',
      passwordHash: await hashPassword('StudentOne#2026'),
      fullName: 'Nguyễn Minh Khôi',
      gradeId: 10,
      isActive: true,
    },
    {
      email: 'stu2@insights.test',
      username: 'stu_insights_2',
      passwordHash: await hashPassword('StudentTwo#2026'),
      fullName: 'Trần Khánh Linh',
      gradeId: 10,
      isActive: true,
    },
  ]);

  app = await buildApp();
  await app.ready();

  adminCookie = await loginCookie('teacher_insights', 'TeacherPass#2026', 'chemora_admin_session', '10.11.0.1');
  student1Cookie = await loginCookie('stu_insights_1', 'StudentOne#2026', 'chemora_student_session', '10.11.0.2');
  student2Cookie = await loginCookie('stu_insights_2', 'StudentTwo#2026', 'chemora_student_session', '10.11.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('auth guard & query validation: unauthenticated and admin cookie are rejected with 401; bad grade returns 400', async () => {
  const unauthRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
  });
  assert.equal(unauthRes.statusCode, 401);

  const adminRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
    headers: { cookie: adminCookie },
  });
  assert.equal(adminRes.statusCode, 401);

  const badGradeRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights?grade=9',
    headers: { cookie: student1Cookie },
  });
  assert.equal(badGradeRes.statusCode, 400);
});

test('empty state: student with no attempts gets honest zero/null metrics', async () => {
  const res = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
    headers: { cookie: student1Cookie },
  });
  assert.equal(res.statusCode, 200);
  const { data } = res.json();

  assert.equal(data.grade_filter, null);
  assert.deepEqual(data.summary, {
    total_submitted_attempts: 0,
    total_answered_questions: 0,
    overall_accuracy_rate: null,
    average_percent_score: null,
    latest_percent_score: null,
    previous_percent_score: null,
    score_delta_percent: null,
    min_answers_for_diagnosis: 5,
    has_enough_data_for_weakness: false,
  });
  assert.deepEqual(data.topics, []);
  assert.deepEqual(data.weak_topics, []);
  assert.deepEqual(data.strengths, []);
  assert.deepEqual(data.weekly_suggestions, []);
  assert.deepEqual(data.score_trend, []);
  assert.equal(data.by_difficulty.length, 4);
  assert.deepEqual(
    data.by_difficulty.map((d: { difficulty: string; label: string; accuracy_rate: number | null }) => ({
      difficulty: d.difficulty,
      label: d.label,
      accuracy_rate: d.accuracy_rate,
    })),
    [
      { difficulty: 'easy', label: 'Biết', accuracy_rate: null },
      { difficulty: 'medium', label: 'Hiểu', accuracy_rate: null },
      { difficulty: 'hard', label: 'Vận dụng', accuracy_rate: null },
      { difficulty: 'expert', label: 'Vận dụng cao', accuracy_rate: null },
    ],
  );
});

test('insights lifecycle: in_progress ignored, <5 threshold guarded, >=5 weak/strength diagnosed, published-only links, cross-student isolation, and zero secret leak', async () => {
  const { db } = await import('../src/db/index.js');
  const { questions } = await import('../src/db/schema.js');

  // Create an UNPUBLISHED practice exam in ch10 (must NEVER appear in related_exam!)
  const unpubExamRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Đề nháp Nguyên tử (Chưa xuất bản)',
      grade_id: 10,
      chapter_id: ch10PublishedId,
      category: 'practice',
      duration_minutes: 15,
      is_published: false,
      questions: [makeMcqQuestion('Nháp 1', 'easy', 'A')],
    },
  });
  assert.equal(unpubExamRes.statusCode, 201);
  const unpublishedExamId = unpubExamRes.json().data.id as string;

  // Create a PUBLISHED practice exam in ch10 (should be recommended for ch10 weak topic)
  const pubPracticeExamRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Luyện tập nhanh Cấu tạo nguyên tử',
      grade_id: 10,
      chapter_id: ch10PublishedId,
      category: 'practice',
      duration_minutes: 20,
      is_published: true,
      questions: [
        makeMcqQuestion('Ch10_Q1', 'easy', 'A'),
        makeMcqQuestion('Ch10_Q2', 'easy', 'A'),
        makeMcqQuestion('Ch10_Q3', 'medium', 'A'),
        makeMcqQuestion('Ch10_Q4', 'hard', 'A'),
      ],
    },
  });
  assert.equal(pubPracticeExamRes.statusCode, 201);
  const pubPracticeExam = pubPracticeExamRes.json().data;

  // Start attempt 1 (4 questions in ch10) -> DO NOT SUBMIT YET -> verify in_progress is completely ignored!
  const start1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${pubPracticeExam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start1Res.statusCode, 201);
  const attempt1Id = start1Res.json().data.attempt_id as string;

  const whileInProgressRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
    headers: { cookie: student1Cookie },
  });
  assert.equal(whileInProgressRes.statusCode, 200);
  assert.equal(whileInProgressRes.json().data.summary.total_submitted_attempts, 0);
  assert.equal(whileInProgressRes.json().data.summary.total_answered_questions, 0);
  assert.deepEqual(whileInProgressRes.json().data.topics, []);

  // Submit attempt 1 with ALL 4 WRONG answers in 'Cấu tạo nguyên tử' (still < 5 answers!)
  const submit1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attempt1Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: pubPracticeExam.questions.map((q: { id: string }) => ({
        question_id: q.id,
        value: 'B',
      })),
    },
  });
  assert.equal(submit1Res.statusCode, 200);

  // Verify BELOW THRESHOLD (< 5 answers): appears in topics with is_sufficient=false, NOT in weak_topics!
  const belowThresholdRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
    headers: { cookie: student1Cookie },
  });
  assert.equal(belowThresholdRes.statusCode, 200);
  const belowData = belowThresholdRes.json().data;

  assert.equal(belowData.summary.total_submitted_attempts, 1);
  assert.equal(belowData.summary.total_answered_questions, 4);
  assert.equal(belowData.summary.overall_accuracy_rate, 0);
  assert.equal(belowData.summary.latest_percent_score, 0);
  assert.equal(belowData.summary.previous_percent_score, null);
  assert.equal(belowData.summary.score_delta_percent, null);
  assert.equal(belowData.summary.has_enough_data_for_weakness, false);
  assert.equal(belowData.topics.length, 1);
  assert.equal(belowData.topics[0].topic, 'Cấu tạo nguyên tử');
  assert.equal(belowData.topics[0].total_answered, 4);
  assert.equal(belowData.topics[0].correct_count, 0);
  assert.equal(belowData.topics[0].accuracy_rate, 0);
  assert.equal(belowData.topics[0].is_sufficient, false);
  assert.deepEqual(belowData.weak_topics, []);
  assert.deepEqual(belowData.weekly_suggestions, []);

  await sleep(15);

  // Now create Exam 2 (chapter_test, Grade 10):
  // - 2 more questions in ch10 (student gets 1 right, 1 wrong -> ch10 total = 1/6 = 17% < 65%, >=5 -> WEAK!)
  // - 5 questions in ch10Strength (student gets 4 right, 1 wrong -> 4/5 = 80% >= 75%, >=5 -> STRENGTH!)
  const exam2Res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Kiểm tra chương Hóa 10 tổng hợp',
      grade_id: 10,
      chapter_id: ch10StrengthId,
      category: 'chapter_test',
      duration_minutes: 30,
      is_published: true,
      questions: [
        makeMcqQuestion('Ch10_Extra_1', 'easy', 'A'),
        makeMcqQuestion('Ch10_Extra_2', 'expert', 'A'),
        makeMcqQuestion('Str_1', 'easy', 'A'),
        makeMcqQuestion('Str_2', 'medium', 'A'),
        makeMcqQuestion('Str_3', 'medium', 'A'),
        makeMcqQuestion('Str_4', 'hard', 'A'),
        makeMcqQuestion('Str_5', 'expert', 'A'),
      ],
    },
  });
  assert.equal(exam2Res.statusCode, 201);
  const exam2 = exam2Res.json().data;

  // Point the first 2 questions to ch10PublishedId so they group into 'Cấu tạo nguyên tử'
  db.update(questions)
    .set({ chapterId: ch10PublishedId })
    .where(eq(questions.id, exam2.questions[0].id))
    .run();
  db.update(questions)
    .set({ chapterId: ch10PublishedId })
    .where(eq(questions.id, exam2.questions[1].id))
    .run();

  const start2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam2.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start2Res.statusCode, 201);
  const attempt2Id = start2Res.json().data.attempt_id as string;

  const submit2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attempt2Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: exam2.questions[0].id, value: 'A' }, // correct (ch10)
        { question_id: exam2.questions[1].id, value: 'C' }, // wrong (ch10)
        { question_id: exam2.questions[2].id, value: 'A' }, // correct (strength)
        { question_id: exam2.questions[3].id, value: 'A' }, // correct (strength)
        { question_id: exam2.questions[4].id, value: 'A' }, // correct (strength)
        { question_id: exam2.questions[5].id, value: 'A' }, // correct (strength)
        { question_id: exam2.questions[6].id, value: 'D' }, // wrong (strength)
      ],
    },
  });
  assert.equal(submit2Res.statusCode, 200);

  await sleep(15);

  // Create Exam 3 (Grade 11, ch11UnpublishedId) with 5 questions -> student gets 1/5 = 20% (WEAK)
  // Because ch11 is UNPUBLISHED, related_lesson MUST be null (never leak lessonInUnpublishedChapterId!)
  const exam3Res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Đề kiểm tra Cân bằng hóa học 11',
      grade_id: 11,
      chapter_id: ch11UnpublishedId,
      category: 'chapter_test',
      duration_minutes: 25,
      is_published: true,
      questions: [
        makeMcqQuestion('G11_1', 'easy', 'A'),
        makeMcqQuestion('G11_2', 'medium', 'A'),
        makeMcqQuestion('G11_3', 'medium', 'A'),
        makeMcqQuestion('G11_4', 'hard', 'A'),
        makeMcqQuestion('G11_5', 'hard', 'A'),
      ],
    },
  });
  assert.equal(exam3Res.statusCode, 201);
  const exam3 = exam3Res.json().data;

  const start3Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam3.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start3Res.statusCode, 201);
  const attempt3Id = start3Res.json().data.attempt_id as string;

  const submit3Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attempt3Id}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: exam3.questions[0].id, value: 'A' }, // correct
        { question_id: exam3.questions[1].id, value: 'B' }, // wrong
        { question_id: exam3.questions[2].id, value: 'B' }, // wrong
        { question_id: exam3.questions[3].id, value: 'B' }, // wrong
        { question_id: exam3.questions[4].id, value: 'B' }, // wrong
      ],
    },
  });
  assert.equal(submit3Res.statusCode, 200);

  // Start another in_progress attempt on exam3 to ensure active attempts NEVER pollute submitted stats
  const start4Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam3.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(start4Res.statusCode, 201);

  // Fetch full insights (all grades)
  const fullRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
    headers: { cookie: student1Cookie },
  });
  assert.equal(fullRes.statusCode, 200);
  const rawBody = fullRes.body;

  // CRITICAL: No secret leak ever
  assert.ok(!rawBody.includes('answer_key_json'), 'Response must never contain answer_key_json');
  assert.ok(!rawBody.includes('explanation_md'), 'Response must never contain explanation_md');
  assert.ok(!rawBody.includes('SECRET_EXPLANATION_FOR_'), 'Response must never contain explanation text');
  assert.ok(!rawBody.includes(unpublishedLessonCh10Id), 'Response must never include unpublished lesson');
  assert.ok(!rawBody.includes(lessonInUnpublishedChapterId), 'Response must never include lesson from unpublished chapter');
  assert.ok(!rawBody.includes(unpublishedExamId), 'Response must never include unpublished exam');

  const { data } = fullRes.json();

  // Summary checks:
  // Attempt 1: 0/8 -> 0%
  // Attempt 2: 10/14 -> 71%
  // Attempt 3: 2/10 -> 20%
  assert.equal(data.summary.total_submitted_attempts, 3);
  assert.equal(data.summary.total_answered_questions, 16); // 4 + 7 + 5
  assert.equal(data.summary.overall_accuracy_rate, Math.round((6 / 16) * 100)); // 1 + 4 + 1 = 6 correct
  assert.equal(data.summary.latest_percent_score, 20);
  assert.equal(data.summary.previous_percent_score, 71);
  assert.equal(data.summary.score_delta_percent, 20 - 71);
  assert.equal(data.summary.average_percent_score, Math.round((0 + 71 + 20) / 3));
  assert.equal(data.summary.has_enough_data_for_weakness, true);

  // Chronological score_trend
  assert.equal(data.score_trend.length, 3);
  assert.deepEqual(
    data.score_trend.map((p: { attempt_id: string }) => p.attempt_id),
    [attempt1Id, attempt2Id, attempt3Id],
  );

  // Weak topics: 'Cấu tạo nguyên tử' (1/6 = 17%) then 'Cân bằng hóa học' (1/5 = 20%)
  assert.equal(data.weak_topics.length, 2);
  assert.equal(data.weak_topics[0].topic, 'Cấu tạo nguyên tử');
  assert.equal(data.weak_topics[0].accuracy_rate, 17);
  assert.equal(data.weak_topics[1].topic, 'Cân bằng hóa học');
  assert.equal(data.weak_topics[1].accuracy_rate, 20);

  // Strengths: 'Liên kết hóa học' (4/5 = 80%)
  assert.equal(data.strengths.length, 1);
  assert.equal(data.strengths[0].topic, 'Liên kết hóa học');
  assert.equal(data.strengths[0].accuracy_rate, 80);

  // Weekly suggestions checks
  assert.equal(data.weekly_suggestions.length, 2);

  const ch10Suggestion = data.weekly_suggestions[0];
  assert.equal(ch10Suggestion.topic, 'Cấu tạo nguyên tử');
  assert.equal(ch10Suggestion.grade_id, 10);
  assert.deepEqual(ch10Suggestion.mistakes_link, {
    grade_id: 10,
    topic: 'Cấu tạo nguyên tử',
  });
  assert.equal(ch10Suggestion.related_lesson?.id, publishedLessonCh10Id);
  assert.equal(ch10Suggestion.related_lesson?.slug, publishedLessonCh10Slug);
  // Must pick the PUBLISHED practice exam, NOT the unpublished practice exam
  assert.equal(ch10Suggestion.related_exam?.id, pubPracticeExam.id);
  assert.equal(ch10Suggestion.related_exam?.category, 'practice');
  assert.ok(ch10Suggestion.reason.includes('1/6'));

  const ch11Suggestion = data.weekly_suggestions[1];
  assert.equal(ch11Suggestion.topic, 'Cân bằng hóa học');
  assert.equal(ch11Suggestion.grade_id, 11);
  // Because ch11 is unpublished, related_lesson MUST be null!
  assert.equal(ch11Suggestion.related_lesson, null);
  // exam3 is published so related_exam points to real exam3
  assert.equal(ch11Suggestion.related_exam?.id, exam3.id);

  // Grade filter test (?grade=10)
  const grade10Res = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights?grade=10',
    headers: { cookie: student1Cookie },
  });
  assert.equal(grade10Res.statusCode, 200);
  const g10Data = grade10Res.json().data;
  assert.equal(g10Data.grade_filter, 10);
  assert.equal(g10Data.summary.total_submitted_attempts, 2);
  assert.equal(g10Data.summary.total_answered_questions, 11);
  assert.equal(g10Data.summary.latest_percent_score, 71);
  assert.equal(g10Data.summary.previous_percent_score, 0);
  assert.equal(g10Data.summary.score_delta_percent, 71);
  assert.ok(g10Data.topics.every((t: { grade_id: number }) => t.grade_id === 10));

  // Cross-student isolation: student 2 MUST see completely empty insights
  const student2Res = await app.inject({
    method: 'GET',
    url: '/api/v1/student/insights',
    headers: { cookie: student2Cookie },
  });
  assert.equal(student2Res.statusCode, 200);
  const s2Data = student2Res.json().data;
  assert.equal(s2Data.summary.total_submitted_attempts, 0);
  assert.equal(s2Data.summary.total_answered_questions, 0);
  assert.equal(s2Data.summary.overall_accuracy_rate, null);
  assert.deepEqual(s2Data.topics, []);
  assert.deepEqual(s2Data.weak_topics, []);
  assert.deepEqual(s2Data.strengths, []);
  assert.deepEqual(s2Data.score_trend, []);
  assert.deepEqual(s2Data.weekly_suggestions, []);
});
