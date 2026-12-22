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

let teacherACookie = '';
let teacherBCookie = '';
let studentCookie = '';

let chapterA10Id = '';
let validQuizA10Id = '';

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

function makeMcqQuestions(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    type: 'mcq' as const,
    difficulty: 'easy' as const,
    points: 1,
    topic: 'Hóa học đời sống',
    explanation_md: `SECRET_EVERYDAY_EXPLANATION_${idx + 1}`,
    content_json: {
      prompt_md: `Câu ${idx + 1}: Hiện tượng sắt bị gỉ thuộc loại phản ứng nào?`,
      options: [
        { id: 'A', text_md: 'Phản ứng oxi hóa - khử' },
        { id: 'B', text_md: 'Phản ứng trung hòa' },
        { id: 'C', text_md: 'Phản ứng nhiệt phân' },
        { id: 'D', text_md: 'Phản ứng trao đổi ion' },
      ],
    },
    answer_key_json: {
      correct_option: 'A',
    },
  }));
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
      email: 'teacher-a-ec@test.local',
      username: 'teacher_a_ec',
      passwordHash: await hashPassword('TeacherAEc#2026'),
      fullName: 'Cô Mai Hóa học',
      role: 'admin',
      isActive: true,
    },
    {
      email: 'teacher-b-ec@test.local',
      username: 'teacher_b_ec',
      passwordHash: await hashPassword('TeacherBEc#2026'),
      fullName: 'Thầy Khoa Hóa học',
      role: 'admin',
      isActive: true,
    },
  ]);

  await db.insert(students).values({
    email: 'student-ec@test.local',
    username: 'student_ec',
    passwordHash: await hashPassword('StudentEc#2026'),
    fullName: 'Nguyễn Minh Anh',
    gradeId: 10,
    isActive: true,
  });

  app = await buildApp();
  await app.ready();

  teacherACookie = await loginCookie(
    'teacher_a_ec',
    'TeacherAEc#2026',
    'chemora_admin_session',
    '10.55.0.1',
  );
  teacherBCookie = await loginCookie(
    'teacher_b_ec',
    'TeacherBEc#2026',
    'chemora_admin_session',
    '10.55.0.2',
  );
  studentCookie = await loginCookie(
    'student_ec',
    'StudentEc#2026',
    'chemora_student_session',
    '10.55.0.3',
  );

  const chRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: teacherACookie },
    payload: {
      grade_id: 10,
      order_index: 1,
      symbol: 'Fe',
      title: 'Phản ứng oxi hóa - khử',
      is_published: true,
    },
  });
  assert.equal(chRes.statusCode, 201);
  chapterA10Id = chRes.json().data.id as string;

  const examRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: teacherACookie },
    payload: {
      title: 'Quiz nhanh Hóa học đời sống (3 câu)',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 8,
      shuffle_questions: false,
      is_published: true,
      questions: makeMcqQuestions(3),
    },
  });
  assert.equal(examRes.statusCode, 201);
  validQuizA10Id = examRes.json().data.id as string;
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('lesson_kind defaults to curriculum, accepts everyday, preserves on omitted update, and rejects invalid values with 400', async () => {
  // Default when omitted on create -> 'curriculum'
  const defaultRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: teacherACookie },
    payload: {
      chapter_id: chapterA10Id,
      order_index: 1,
      title: 'Bài 1: Số oxi hóa chuẩn',
      slug: 'bai-1-so-oxi-hoa-chuan',
      content_md: '## Số oxi hóa\n\nQuy tắc xác định số oxi hóa.',
      is_published: true,
    },
  });
  assert.equal(defaultRes.statusCode, 201);
  const curriculumLesson = defaultRes.json().data;
  assert.equal(curriculumLesson.lesson_kind, 'curriculum');

  // Create everyday lesson (initially draft) + quiz linked
  const everydayRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: teacherACookie },
    payload: {
      chapter_id: chapterA10Id,
      order_index: 2,
      title: 'Vì sao đinh sắt để ngoài trời bị gỉ?',
      slug: 'vi-sao-dinh-sat-bi-gi-ec',
      summary: 'Giải thích hiện tượng sắt bị gỉ bằng phản ứng oxi hóa - khử.',
      content_md: '## Sắt bị gỉ\n\n$$\\ce{4Fe + 3O2 + 2xH2O -> 2Fe2O3.xH2O}$$',
      lesson_kind: 'everyday',
      is_published: false,
      end_quiz_exam_id: validQuizA10Id,
    },
  });
  assert.equal(everydayRes.statusCode, 201);
  const everydayLesson = everydayRes.json().data;
  assert.equal(everydayLesson.lesson_kind, 'everyday');
  assert.equal(everydayLesson.end_quiz_exam_id, validQuizA10Id);

  // Omitting lesson_kind on PUT must preserve 'everyday'
  const updateOmittedRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/lessons/${everydayLesson.id}`,
    headers: { cookie: teacherACookie },
    payload: {
      summary: 'Cập nhật tóm tắt mà không truyền lesson_kind.',
    },
  });
  assert.equal(updateOmittedRes.statusCode, 200);
  assert.equal(updateOmittedRes.json().data.lesson_kind, 'everyday');
  assert.equal(updateOmittedRes.json().data.end_quiz_exam_id, validQuizA10Id);

  // Verify GET /admin/lessons/:id returns lesson_kind
  const detailRes = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/lessons/${everydayLesson.id}`,
    headers: { cookie: teacherACookie },
  });
  assert.equal(detailRes.statusCode, 200);
  assert.equal(detailRes.json().data.lesson_kind, 'everyday');

  // Verify GET /admin/lessons?kind=everyday filters properly
  const adminEverydayList = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/lessons?kind=everyday',
    headers: { cookie: teacherACookie },
  });
  assert.equal(adminEverydayList.statusCode, 200);
  const adminEverydayRows = adminEverydayList.json().data as Array<{
    id: string;
    lesson_kind: string;
  }>;
  assert.equal(adminEverydayRows.length, 1);
  assert.equal(adminEverydayRows[0]!.id, everydayLesson.id);
  assert.equal(adminEverydayRows[0]!.lesson_kind, 'everyday');

  // Invalid lesson_kind rejected with 400 on POST and PUT
  for (const badKind of ['invalid_kind', '', 'EVERYDAY', 123]) {
    const badCreate = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/lessons',
      headers: { cookie: teacherACookie },
      payload: {
        chapter_id: chapterA10Id,
        order_index: 9,
        title: 'Bài loại không hợp lệ',
        content_md: 'Nội dung',
        lesson_kind: badKind,
      },
    });
    assert.equal(badCreate.statusCode, 400, `Expected 400 for POST lesson_kind=${String(badKind)}`);

    const badUpdate = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/lessons/${everydayLesson.id}`,
      headers: { cookie: teacherACookie },
      payload: {
        lesson_kind: badKind,
      },
    });
    assert.equal(badUpdate.statusCode, 400, `Expected 400 for PUT lesson_kind=${String(badKind)}`);
  }

  // Ownership isolation: Teacher B cannot view, update, or delete Teacher A's everyday lesson
  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/admin/lessons/${everydayLesson.id}`,
        headers: { cookie: teacherBCookie },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/lessons/${everydayLesson.id}`,
        headers: { cookie: teacherBCookie },
        payload: { lesson_kind: 'curriculum' },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/lessons/${everydayLesson.id}`,
        headers: { cookie: teacherBCookie },
      })
    ).statusCode,
    404,
  );

  // Unpublished everyday lesson is hidden from students
  const hiddenStudentChapters = await app.inject({
    method: 'GET',
    url: '/api/v1/student/grades/10/chapters?kind=everyday',
    headers: { cookie: studentCookie },
  });
  assert.equal(hiddenStudentChapters.statusCode, 200);
  assert.equal((hiddenStudentChapters.json().data as unknown[]).length, 0);

  const hiddenStudentDetail = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/vi-sao-dinh-sat-bi-gi-ec',
    headers: { cookie: studentCookie },
  });
  assert.equal(hiddenStudentDetail.statusCode, 404);

  // Publish everyday lesson -> now visible, filterable, and quiz works safely
  const publishRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/lessons/${everydayLesson.id}`,
    headers: { cookie: teacherACookie },
    payload: {
      is_published: true,
    },
  });
  assert.equal(publishRes.statusCode, 200);
  assert.equal(publishRes.json().data.lesson_kind, 'everyday');
  assert.equal(publishRes.json().data.is_published, true);

  // Filter ?kind=everyday returns only everyday lesson
  const studentEverydayRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/grades/10/chapters?kind=everyday',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentEverydayRes.statusCode, 200);
  const everydayChapters = studentEverydayRes.json().data as Array<{
    lessons: Array<{ id: string; slug: string; lesson_kind: string }>;
  }>;
  assert.equal(everydayChapters.length, 1);
  assert.equal(everydayChapters[0]!.lessons.length, 1);
  assert.equal(everydayChapters[0]!.lessons[0]!.slug, 'vi-sao-dinh-sat-bi-gi-ec');
  assert.equal(everydayChapters[0]!.lessons[0]!.lesson_kind, 'everyday');

  // Filter ?kind=curriculum returns only curriculum lesson
  const studentCurriculumRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/grades/10/chapters?kind=curriculum',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentCurriculumRes.statusCode, 200);
  const curriculumChapters = studentCurriculumRes.json().data as Array<{
    lessons: Array<{ id: string; slug: string; lesson_kind: string }>;
  }>;
  assert.equal(curriculumChapters.length, 1);
  assert.equal(curriculumChapters[0]!.lessons.length, 1);
  assert.equal(curriculumChapters[0]!.lessons[0]!.slug, 'bai-1-so-oxi-hoa-chuan');
  assert.equal(curriculumChapters[0]!.lessons[0]!.lesson_kind, 'curriculum');

  // Default (no kind query) returns both lessons with their lesson_kind
  const studentAllRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/grades/10/chapters',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentAllRes.statusCode, 200);
  const allLessons = (
    studentAllRes.json().data as Array<{ lessons: Array<{ slug: string; lesson_kind: string }> }>
  )[0]!.lessons;
  assert.equal(allLessons.length, 2);
  assert.deepEqual(
    allLessons.map((l) => [l.slug, l.lesson_kind]),
    [
      ['bai-1-so-oxi-hoa-chuan', 'curriculum'],
      ['vi-sao-dinh-sat-bi-gi-ec', 'everyday'],
    ],
  );

  // Student reads everyday lesson -> lesson_kind='everyday' + safe end_quiz metadata (no secrets)
  const studentDetailRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lessons/vi-sao-dinh-sat-bi-gi-ec',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentDetailRes.statusCode, 200);
  assert.equal(studentDetailRes.body.includes('SECRET_EVERYDAY_EXPLANATION'), false);
  assert.equal(studentDetailRes.body.includes('answer_key_json'), false);
  const detailData = studentDetailRes.json().data;
  assert.equal(detailData.lesson_kind, 'everyday');
  assert.equal(detailData.end_quiz.exam_id, validQuizA10Id);
  assert.equal(detailData.end_quiz.question_count, 3);

  // Dashboard continue_lesson reflects lesson_kind='everyday'
  const dashRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/dashboard',
    headers: { cookie: studentCookie },
  });
  assert.equal(dashRes.statusCode, 200);
  assert.equal(dashRes.json().data.continue_lesson.slug, 'vi-sao-dinh-sat-bi-gi-ec');
  assert.equal(dashRes.json().data.continue_lesson.lesson_kind, 'everyday');
});
