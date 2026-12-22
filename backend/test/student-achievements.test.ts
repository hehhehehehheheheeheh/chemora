import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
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

interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  category: 'lessons' | 'exams' | 'mistakes' | 'labs' | 'overall';
  earned: boolean;
  progress: number;
  target: number;
}

interface AchievementsPayload {
  total_xp: number;
  level: number;
  level_title: string;
  xp_per_level: number;
  xp_in_level: number;
  xp_to_next_level: number;
  progress_percent: number;
  privacy_note: string;
  stats: {
    completed_lessons: number;
    completed_exams: number;
    resolved_mistakes: number;
    completed_lab_simulations: number;
    total_submitted_attempts: number;
  };
  xp_breakdown: Array<{
    key: 'lessons' | 'exams' | 'mistakes' | 'labs';
    label: string;
    count: number;
    xp_per_item: number;
    total_xp: number;
  }>;
  badges: AchievementBadge[];
}

let app: FastifyInstance;
let closeDbFn: () => Promise<void>;
let adminId = '';
let adminCookie = '';
let student1Cookie = '';
let student2Cookie = '';

let chapter10Id = '';
const lessonIds: string[] = [];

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

function makeMcqQuestion(prompt: string, correctOption: 'A' | 'B' | 'C' | 'D' = 'A', points = 2) {
  return {
    type: 'mcq' as const,
    difficulty: 'easy' as const,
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
    explanation_md: `Lời giải cho ${prompt}`,
  };
}

async function createPublishedExam(title: string, questionCount: number) {
  const questions = Array.from({ length: questionCount }, (_, idx) =>
    makeMcqQuestion(`${title} - Câu ${idx + 1}`, 'A'),
  );
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title,
      grade_id: 10,
      chapter_id: chapter10Id,
      category: 'practice',
      duration_minutes: 30,
      is_published: true,
      questions,
    },
  });
  assert.equal(res.statusCode, 201);
  return res.json().data as { id: string; questions: Array<{ id: string }> };
}

async function startAndSubmitExam(
  cookie: string,
  examId: string,
  answers: Array<{ question_id: string; value: string }>,
) {
  const startRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${examId}/attempts`,
    headers: { cookie },
  });
  assert.equal(startRes.statusCode, 201);
  const attemptId = startRes.json().data.attempt_id as string;

  const submitRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attemptId}/submit`,
    headers: { cookie },
    payload: { answers },
  });
  assert.equal(submitRes.statusCode, 200);
  return attemptId;
}

async function getAchievements(cookie: string): Promise<AchievementsPayload> {
  const res = await app.inject({
    method: 'GET',
    url: '/api/v1/student/achievements',
    headers: { cookie },
  });
  assert.equal(res.statusCode, 200);
  return res.json().data as AchievementsPayload;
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
      email: 'teacher-achievements@test.local',
      username: 'teacher_achievements',
      passwordHash: await hashPassword('TeacherPass#2026'),
      fullName: 'Cô Lan Hương',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminId = admin!.id;

  const [ch10] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminId,
      orderIndex: 1,
      symbol: 'Ng',
      title: 'Cấu tạo nguyên tử',
      slug: 'cau-tao-nguyen-tu-achievements',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  chapter10Id = ch10!.id;

  for (let i = 1; i <= 5; i += 1) {
    const [lesson] = await db
      .insert(lessons)
      .values({
        chapterId: chapter10Id,
        instructorId: adminId,
        orderIndex: i,
        title: `Bài ${i}: Kiến thức Hóa 10 phần ${i}`,
        slug: `bai-${i}-kien-thuc-hoa-10-ach`,
        contentMd: `# Nội dung bài ${i}`,
        isPublished: true,
      })
      .returning({ id: lessons.id });
    lessonIds.push(lesson!.id);
  }

  await db.insert(students).values([
    {
      email: 'stu1@achievements.test',
      username: 'stu_ach_1',
      passwordHash: await hashPassword('StudentOne#2026'),
      fullName: 'Nguyễn Gia Bảo',
      gradeId: 10,
      isActive: true,
    },
    {
      email: 'stu2@achievements.test',
      username: 'stu_ach_2',
      passwordHash: await hashPassword('StudentTwo#2026'),
      fullName: 'Phạm Bảo Ngọc',
      gradeId: 10,
      isActive: true,
    },
  ]);

  app = await buildApp();
  await app.ready();

  adminCookie = await loginCookie(
    'teacher_achievements',
    'TeacherPass#2026',
    'chemora_admin_session',
    '10.14.0.1',
  );
  student1Cookie = await loginCookie(
    'stu_ach_1',
    'StudentOne#2026',
    'chemora_student_session',
    '10.14.0.2',
  );
  student2Cookie = await loginCookie(
    'stu_ach_2',
    'StudentTwo#2026',
    'chemora_student_session',
    '10.14.0.3',
  );
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('auth guard & read-only enforcement: unauthenticated and admin cookies get 401; POST/PUT/PATCH fail with 404/405', async () => {
  const unauthRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/achievements',
  });
  assert.equal(unauthRes.statusCode, 401);

  const adminRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/achievements',
    headers: { cookie: adminCookie },
  });
  assert.equal(adminRes.statusCode, 401);

  for (const method of ['POST', 'PUT', 'PATCH'] as const) {
    const mutationRes = await app.inject({
      method,
      url: '/api/v1/student/achievements',
      headers: { cookie: student1Cookie },
      payload: { total_xp: 9999 },
    });
    assert.ok(
      mutationRes.statusCode === 404 || mutationRes.statusCode === 405,
      `Expected ${method} /api/v1/student/achievements to fail with 404 or 405, got ${mutationRes.statusCode}`,
    );
  }
});

test('empty state: brand-new student receives honest zero XP, level 1, 0% progress, and no earned badges', async () => {
  const data = await getAchievements(student1Cookie);

  assert.equal(data.total_xp, 0);
  assert.equal(data.level, 1);
  assert.equal(data.level_title, 'Người mới nhập môn');
  assert.equal(data.xp_per_level, 100);
  assert.equal(data.xp_in_level, 0);
  assert.equal(data.xp_to_next_level, 100);
  assert.equal(data.progress_percent, 0);
  assert.ok(data.privacy_note.includes('không có bảng xếp hạng'));

  assert.deepEqual(data.stats, {
    completed_lessons: 0,
    completed_exams: 0,
    resolved_mistakes: 0,
    completed_lab_simulations: 0,
    total_submitted_attempts: 0,
  });

  assert.equal(data.xp_breakdown.length, 4);
  for (const item of data.xp_breakdown) {
    assert.equal(item.count, 0);
    assert.equal(item.total_xp, 0);
  }

  assert.ok(data.badges.length >= 6 && data.badges.length <= 8);
  assert.equal(
    data.badges.filter((b) => b.earned).length,
    0,
    'Brand-new student must have zero earned badges',
  );
  for (const badge of data.badges) {
    assert.equal(badge.progress, 0);
    assert.ok(badge.target >= 1);
  }
});

test('strict cross-student isolation: Student B activity never affects Student A', async () => {
  const examB = await createPublishedExam('Đề tách biệt Học sinh B', 2);

  // Student B completes a lesson
  const lessonRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/lessons/${lessonIds[0]}/progress`,
    headers: { cookie: student2Cookie },
    payload: { status: 'completed' },
  });
  assert.equal(lessonRes.statusCode, 200);

  // Student B submits exam with 1 wrong answer, then resolves that mistake
  await startAndSubmitExam(student2Cookie, examB.id, [
    { question_id: examB.questions[0]!.id, value: 'B' }, // wrong
    { question_id: examB.questions[1]!.id, value: 'A' }, // correct
  ]);
  await sleep(20);
  const resolveRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/mistakes/${examB.questions[0]!.id}`,
    headers: { cookie: student2Cookie },
    payload: { is_resolved: true },
  });
  assert.equal(resolveRes.statusCode, 200);

  // Student B saves a lab simulation
  const labRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student2Cookie },
    payload: {
      simulation_id: 'ph_scale',
      parameters_json: { ph: 2.5 },
      check_passed: true,
    },
  });
  assert.equal(labRes.statusCode, 201);

  // Student B: 1 lesson (10) + 1 exam (20) + 1 resolved mistake (5) + 1 lab (10) = 45 XP
  const dataB = await getAchievements(student2Cookie);
  assert.equal(dataB.total_xp, 45);
  assert.deepEqual(dataB.stats, {
    completed_lessons: 1,
    completed_exams: 1,
    resolved_mistakes: 1,
    completed_lab_simulations: 1,
    total_submitted_attempts: 1,
  });

  // Student A MUST remain completely unaffected at 0 XP
  const dataA = await getAchievements(student1Cookie);
  assert.equal(dataA.total_xp, 0);
  assert.equal(dataA.level, 1);
  assert.deepEqual(dataA.stats, {
    completed_lessons: 0,
    completed_exams: 0,
    resolved_mistakes: 0,
    completed_lab_simulations: 0,
    total_submitted_attempts: 0,
  });
  assert.equal(dataA.badges.filter((b) => b.earned).length, 0);
});

test('deduplication, mistake reopening parity, and 100 XP level progression', async () => {
  const exam1 = await createPublishedExam('Đề Luyện tập Số 1', 4);
  const exam2 = await createPublishedExam('Đề Luyện tập Số 2', 2);

  // 1. in_progress lesson awards 0 XP; completing it awards 10 XP
  const inProgLessonRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/lessons/${lessonIds[0]}/progress`,
    headers: { cookie: student1Cookie },
    payload: { status: 'in_progress' },
  });
  assert.equal(inProgLessonRes.statusCode, 200);
  assert.equal((await getAchievements(student1Cookie)).total_xp, 0);

  const compLesson1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/lessons/${lessonIds[0]}/progress`,
    headers: { cookie: student1Cookie },
    payload: { status: 'completed' },
  });
  assert.equal(compLesson1Res.statusCode, 200);
  assert.equal((await getAchievements(student1Cookie)).total_xp, 10);

  // 2. Start exam2 as in_progress (do NOT submit) -> must award 0 XP
  const startExam2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam2.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(startExam2Res.statusCode, 201);
  const exam2AttemptId = startExam2Res.json().data.attempt_id as string;
  {
    const snap = await getAchievements(student1Cookie);
    assert.equal(snap.stats.completed_exams, 0);
    assert.equal(snap.stats.total_submitted_attempts, 0);
    assert.equal(snap.total_xp, 10);
  }

  // 3. Submit exam1 twice (retake deduplication):
  // Attempt 1: miss Q0, Q1, Q2, Q3
  await startAndSubmitExam(student1Cookie, exam1.id, [
    { question_id: exam1.questions[0]!.id, value: 'B' },
    { question_id: exam1.questions[1]!.id, value: 'B' },
    { question_id: exam1.questions[2]!.id, value: 'B' },
    { question_id: exam1.questions[3]!.id, value: 'B' },
  ]);
  await sleep(25);

  // Resolve Q0 mistake -> +5 XP (total: 10 lesson + 20 exam + 5 mistake = 35 XP)
  const resolveQ0Res = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/mistakes/${exam1.questions[0]!.id}`,
    headers: { cookie: student1Cookie },
    payload: { is_resolved: true },
  });
  assert.equal(resolveQ0Res.statusCode, 200);
  {
    const snap = await getAchievements(student1Cookie);
    assert.equal(snap.stats.completed_exams, 1);
    assert.equal(snap.stats.total_submitted_attempts, 1);
    assert.equal(snap.stats.resolved_mistakes, 1);
    assert.equal(snap.total_xp, 35);
  }

  // Retake exam1 after resolving Q0 and get Q0 WRONG again ->
  // (a) completed_exams stays 1 (no double XP), total_submitted_attempts becomes 2
  // (b) Q0 mistake reopens -> resolved_mistakes drops from 1 back to 0 (-5 XP -> 30 XP total!)
  await sleep(25);
  await startAndSubmitExam(student1Cookie, exam1.id, [
    { question_id: exam1.questions[0]!.id, value: 'C' }, // wrong again -> reopens Q0!
    { question_id: exam1.questions[1]!.id, value: 'A' },
    { question_id: exam1.questions[2]!.id, value: 'A' },
    { question_id: exam1.questions[3]!.id, value: 'A' },
  ]);
  {
    const snap = await getAchievements(student1Cookie);
    assert.equal(snap.stats.completed_exams, 1, 'Retaking the same exam must not double-count XP');
    assert.equal(snap.stats.total_submitted_attempts, 2);
    assert.equal(
      snap.stats.resolved_mistakes,
      0,
      'A newer wrong submission must reopen the resolved mistake and remove its 5 XP',
    );
    assert.equal(snap.total_xp, 30);
  }

  // 4. Lab deduplication & check_passed = false still counts once per distinct simulation_id
  const lab1a = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'ph_scale',
      parameters_json: { ph: 1.5 },
      check_passed: false,
    },
  });
  assert.equal(lab1a.statusCode, 201);

  const lab1b = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'ph_scale',
      parameters_json: { ph: 7.0 },
      check_passed: true,
    },
  });
  assert.equal(lab1b.statusCode, 201);

  {
    const snap = await getAchievements(student1Cookie);
    assert.equal(
      snap.stats.completed_lab_simulations,
      1,
      'Saving the same simulation_id twice must only award 10 XP once',
    );
    assert.equal(snap.total_xp, 40); // 10 lesson + 20 exam + 0 mistakes + 10 lab
  }

  // 5. Push to exactly 100 XP to verify level threshold & badge unlocks:
  // Complete lesson 2 (+10 -> 50)
  await app.inject({
    method: 'POST',
    url: `/api/v1/student/lessons/${lessonIds[1]}/progress`,
    headers: { cookie: student1Cookie },
    payload: { status: 'completed' },
  });

  // Submit the previously in_progress exam2 (+20 -> 70)
  const submitExam2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${exam2AttemptId}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [
        { question_id: exam2.questions[0]!.id, value: 'A' },
        { question_id: exam2.questions[1]!.id, value: 'A' },
      ],
    },
  });
  assert.equal(submitExam2Res.statusCode, 200);

  // Resolve all 4 mistakes from exam1 (including re-resolving Q0 after reopen) (+20 -> 90)
  await sleep(25);
  for (const q of exam1.questions) {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/v1/student/mistakes/${q.id}`,
      headers: { cookie: student1Cookie },
      payload: { is_resolved: true },
    });
    assert.equal(res.statusCode, 200);
  }

  // Save a second distinct lab simulation with check_passed = false (+10 -> 100!)
  const lab2Res = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'neutralization',
      parameters_json: { acidMl: 20, baseMl: 20 },
      check_passed: false,
    },
  });
  assert.equal(lab2Res.statusCode, 201);

  // Verify exact 100 XP -> Level 2 boundary
  const at100 = await getAchievements(student1Cookie);
  assert.equal(at100.total_xp, 100);
  assert.equal(at100.level, 2);
  assert.equal(at100.level_title, 'Học viên tích cực');
  assert.equal(at100.xp_per_level, 100);
  assert.equal(at100.xp_in_level, 0);
  assert.equal(at100.xp_to_next_level, 100);
  assert.equal(at100.progress_percent, 0);
  assert.deepEqual(at100.stats, {
    completed_lessons: 2,
    completed_exams: 2,
    resolved_mistakes: 4,
    completed_lab_simulations: 2,
    total_submitted_attempts: 3,
  });

  const breakdownMap = new Map(at100.xp_breakdown.map((b) => [b.key, b]));
  assert.equal(breakdownMap.get('lessons')?.total_xp, 20);
  assert.equal(breakdownMap.get('exams')?.total_xp, 40);
  assert.equal(breakdownMap.get('mistakes')?.total_xp, 20);
  assert.equal(breakdownMap.get('labs')?.total_xp, 20);

  const badgeMap = new Map(at100.badges.map((b) => [b.id, b]));
  assert.equal(badgeMap.get('first_lesson')?.earned, true);
  assert.equal(badgeMap.get('first_exam')?.earned, true);
  assert.equal(badgeMap.get('first_mistake_fixed')?.earned, true);
  assert.equal(badgeMap.get('lab_pioneer')?.earned, true);
  assert.equal(badgeMap.get('chemora_all_rounder')?.earned, true);
  assert.equal(badgeMap.get('chemora_all_rounder')?.progress, 4);

  // Higher-tier badges remain in-progress with accurate progress counts
  assert.equal(badgeMap.get('lesson_explorer')?.earned, false);
  assert.equal(badgeMap.get('lesson_explorer')?.progress, 2);
  assert.equal(badgeMap.get('lesson_explorer')?.target, 5);
  assert.equal(badgeMap.get('exam_veteran')?.earned, false);
  assert.equal(badgeMap.get('exam_veteran')?.progress, 2);
  assert.equal(badgeMap.get('mistake_master')?.earned, false);
  assert.equal(badgeMap.get('mistake_master')?.progress, 4);

  // Complete 1 more lesson -> 110 XP -> still Level 2, 10% into Level 2, 90 XP to Level 3
  await app.inject({
    method: 'POST',
    url: `/api/v1/student/lessons/${lessonIds[2]}/progress`,
    headers: { cookie: student1Cookie },
    payload: { status: 'completed' },
  });
  const at110 = await getAchievements(student1Cookie);
  assert.equal(at110.total_xp, 110);
  assert.equal(at110.level, 2);
  assert.equal(at110.xp_in_level, 10);
  assert.equal(at110.xp_to_next_level, 90);
  assert.equal(at110.progress_percent, 10);
});
