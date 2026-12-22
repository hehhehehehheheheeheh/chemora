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
let adminACookie = '';
let adminBCookie = '';

let adminAId = '';
let adminBId = '';
let studentId = '';
let legacyChapterId = '';
let legacyLessonId = '';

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
    { chapters, exams, gameRooms, grades, lessons, materials, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  // Seed grades
  for (const g of [
    { id: 10, name: 'Hóa học 10', slug: 'hoa-10', colorToken: 'grade-10' },
    { id: 11, name: 'Hóa học 11', slug: 'hoa-11', colorToken: 'grade-11' },
    { id: 12, name: 'Hóa học 12', slug: 'hoa-12', colorToken: 'grade-12' },
  ]) {
    await db.insert(grades).values(g).onConflictDoNothing();
  }

  await db.insert(teachers).values({
    email: 'owner-cms@test.local',
    username: 'owner_cms',
    passwordHash: await hashPassword('OwnerCms#2026'),
    fullName: 'Chủ hệ thống CMS',
    role: 'owner',
    isActive: true,
  });

  const [adminA] = await db
    .insert(teachers)
    .values({
      email: 'admin-a-cms@test.local',
      username: 'admin_a_cms',
      passwordHash: await hashPassword('AdminACms#2026'),
      fullName: 'Cô An Hóa học',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminAId = adminA!.id;

  const [adminB] = await db
    .insert(teachers)
    .values({
      email: 'admin-b-cms@test.local',
      username: 'admin_b_cms',
      passwordHash: await hashPassword('AdminBCms#2026'),
      fullName: 'Thầy Bình Hóa học',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminBId = adminB!.id;

  const [stu] = await db
    .insert(students)
    .values({
      email: 'student-cms@test.local',
      username: 'stu_cms',
      passwordHash: await hashPassword('StudentCms#2026'),
      fullName: 'Trần Học Sinh',
      gradeId: 10,
      isActive: true,
    })
    .returning({ id: students.id });
  studentId = stu!.id;

  // Legacy unassigned chapter + lesson (instructorId: null)
  const [legacyCh] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: null,
      orderIndex: 1,
      symbol: 'Na',
      title: 'Chương di sản chưa phân công',
      slug: 'chuong-di-san-cms',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  legacyChapterId = legacyCh!.id;

  const [legacyLs] = await db
    .insert(lessons)
    .values({
      chapterId: legacyChapterId,
      instructorId: null,
      orderIndex: 1,
      title: 'Bài học di sản chưa phân công',
      slug: 'bai-hoc-di-san-cms',
      contentMd: 'Nội dung di sản',
      isPublished: false,
    })
    .returning({ id: lessons.id });
  legacyLessonId = legacyLs!.id;

  // Seed materials, exams, and game rooms for Admin A and Admin B to verify overview isolation
  await db.insert(materials).values([
    {
      instructorId: adminAId,
      kind: 'roadmap',
      gradeId: 10,
      title: 'Lộ trình Hóa 10 của Cô An',
      isPublished: true,
    },
    {
      instructorId: adminAId,
      kind: 'outline',
      gradeId: 10,
      title: 'Đề cương nháp của Cô An',
      isPublished: false,
    },
    {
      instructorId: adminBId,
      kind: 'curriculum',
      gradeId: 11,
      title: 'Giáo trình của Thầy Bình',
      isPublished: true,
    },
  ]);

  await db.insert(exams).values([
    {
      gradeId: 10,
      instructorId: adminAId,
      category: 'practice',
      title: 'Đề ôn chương 1 của Cô An',
      durationMinutes: 30,
      isPublished: true,
    },
    {
      gradeId: 10,
      instructorId: adminAId,
      category: 'chapter_test',
      title: 'Đề nháp của Cô An',
      durationMinutes: 45,
      isPublished: false,
    },
    {
      gradeId: 11,
      instructorId: adminBId,
      category: 'practice',
      title: 'Đề của Thầy Bình',
      durationMinutes: 20,
      isPublished: true,
    },
  ]);

  await db.insert(gameRooms).values([
    {
      joinCode: 'AAAA01',
      hostId: adminAId,
      title: 'Phòng chờ Cô An',
      mode: 'speed_race',
      questionIdsJson: [],
      status: 'waiting',
    },
    {
      joinCode: 'AAAA02',
      hostId: adminAId,
      title: 'Phòng đang chơi Cô An',
      mode: 'knowledge_duel',
      questionIdsJson: [],
      status: 'playing',
    },
    {
      joinCode: 'AAAA03',
      hostId: adminAId,
      title: 'Phòng đã kết thúc Cô An',
      mode: 'speed_race',
      questionIdsJson: [],
      status: 'finished',
    },
    {
      joinCode: 'BBBB01',
      hostId: adminBId,
      title: 'Phòng chờ Thầy Bình',
      mode: 'speed_race',
      questionIdsJson: [],
      status: 'waiting',
    },
  ]);

  app = await buildApp();
  await app.ready();

  ownerCookie = await loginCookie('owner_cms', 'OwnerCms#2026', 'chemora_admin_session', '10.12.0.1');
  adminACookie = await loginCookie('admin_a_cms', 'AdminACms#2026', 'chemora_admin_session', '10.12.0.2');
  adminBCookie = await loginCookie('admin_b_cms', 'AdminBCms#2026', 'chemora_admin_session', '10.12.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('owner gets 403 on all /api/v1/admin CMS routes', async () => {
  for (const url of ['/api/v1/admin/overview', '/api/v1/admin/chapters', '/api/v1/admin/lessons']) {
    const res = await app.inject({
      method: 'GET',
      url,
      headers: { cookie: ownerCookie },
    });
    assert.equal(res.statusCode, 403, `Expected 403 for Owner GET ${url}`);
  }

  const createCh = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: ownerCookie },
    payload: { grade_id: 10, order_index: 1, title: 'Owner thử tạo chương' },
  });
  assert.equal(createCh.statusCode, 403);
});

test('strict instructor ownership isolation between Admin A, Admin B, and legacy unassigned records', async () => {
  // Admin A creates a chapter (attempting to spoof instructor_id should be ignored)
  const createChA = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: adminACookie },
    payload: {
      grade_id: 10,
      order_index: 1,
      symbol: 'Cl',
      title: 'Cấu tạo nguyên tử - Cô An',
      description: 'Chương của Cô An',
      is_published: true,
      instructor_id: adminBId,
    },
  });
  assert.equal(createChA.statusCode, 201);
  const chapterA = createChA.json().data;
  assert.equal(chapterA.lesson_count, 0);

  // Admin A creates a published lesson and a draft lesson in chapterA
  const createLsPub = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: adminACookie },
    payload: {
      chapter_id: chapterA.id,
      order_index: 1,
      title: 'Bài 1: Thành phần nguyên tử',
      content_md: '## Thành phần\n\nProton, neutron và electron.',
      estimated_minutes: 20,
      is_published: true,
    },
  });
  assert.equal(createLsPub.statusCode, 201);
  const lessonPubA = createLsPub.json().data;
  assert.equal(lessonPubA.grade_id, 10);
  assert.equal(lessonPubA.chapter_title, 'Cấu tạo nguyên tử - Cô An');

  const createLsDraft = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: adminACookie },
    payload: {
      chapter_id: chapterA.id,
      order_index: 2,
      title: 'Bài 2: Đồng vị (Nháp)',
      content_md: '## Đồng vị\n\nBản nháp.',
      estimated_minutes: 15,
      is_published: false,
    },
  });
  assert.equal(createLsDraft.statusCode, 201);
  const lessonDraftA = createLsDraft.json().data;

  // Admin B creates their own chapter to ensure Admin A overview ignores Admin B data
  const createChB = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: adminBCookie },
    payload: {
      grade_id: 11,
      order_index: 1,
      symbol: 'N',
      title: 'Nitrogen - Thầy Bình',
      is_published: true,
    },
  });
  assert.equal(createChB.statusCode, 201);
  const chapterB = createChB.json().data;

  // Admin A's chapters list includes lesson_count=2 and ONLY Admin A's chapter
  const listChA = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/chapters',
    headers: { cookie: adminACookie },
  });
  assert.equal(listChA.statusCode, 200);
  const chaptersA = listChA.json().data;
  assert.equal(chaptersA.length, 1);
  assert.equal(chaptersA[0].id, chapterA.id);
  assert.equal(chaptersA[0].lesson_count, 2);

  // Admin B cannot view, update, or delete Admin A's chapter
  assert.equal(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/chapters/${chapterA.id}`,
        headers: { cookie: adminBCookie },
        payload: { title: 'Bị sửa trộm' },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/chapters/${chapterA.id}`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );

  // Admin B cannot create a lesson inside Admin A's chapter
  const crossCreateLesson = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: adminBCookie },
    payload: {
      chapter_id: chapterA.id,
      order_index: 3,
      title: 'Bài chèn trái phép',
      content_md: 'Nội dung',
      is_published: false,
    },
  });
  assert.equal(crossCreateLesson.statusCode, 404);

  // Admin B cannot view, update, or delete Admin A's lesson
  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/admin/lessons/${lessonPubA.id}`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/lessons/${lessonPubA.id}`,
        headers: { cookie: adminBCookie },
        payload: { title: 'Bị sửa trộm' },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/lessons/${lessonDraftA.id}`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );

  // Admin A cannot move their own lesson into Admin B's chapter
  assert.equal(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/lessons/${lessonDraftA.id}`,
        headers: { cookie: adminACookie },
        payload: { chapter_id: chapterB.id },
      })
    ).statusCode,
    404,
  );

  // Legacy unassigned chapter & lesson (instructorId: null) return 404 for both Admin A and Admin B
  for (const cookie of [adminACookie, adminBCookie]) {
    assert.equal(
      (
        await app.inject({
          method: 'PUT',
          url: `/api/v1/admin/chapters/${legacyChapterId}`,
          headers: { cookie },
          payload: { title: 'Chiếm chương di sản' },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/v1/admin/chapters/${legacyChapterId}`,
          headers: { cookie },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await app.inject({
          method: 'GET',
          url: `/api/v1/admin/lessons/${legacyLessonId}`,
          headers: { cookie },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await app.inject({
          method: 'PUT',
          url: `/api/v1/admin/lessons/${legacyLessonId}`,
          headers: { cookie },
          payload: { title: 'Chiếm bài di sản' },
        })
      ).statusCode,
      404,
    );
    assert.equal(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/v1/admin/lessons/${legacyLessonId}`,
          headers: { cookie },
        })
      ).statusCode,
      404,
    );
  }

  // Admin A's overview returns ONLY Admin A's stats (no global student counts or Admin B's records)
  const ovRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/overview',
    headers: { cookie: adminACookie },
  });
  assert.equal(ovRes.statusCode, 200);
  const ov = ovRes.json().data;
  assert.equal('total_students' in ov.stats, false);
  assert.equal('total_questions' in ov.stats, false);
  assert.deepEqual(ov.stats, {
    total_chapters: 1,
    published_lessons: 1,
    draft_lessons: 1,
    total_materials: 2,
    published_materials: 1,
    total_exams: 2,
    published_exams: 1,
    active_game_rooms: 2,
  });
  assert.equal(ov.recent_lessons.length, 2);
  assert.equal(ov.recent_exams.length, 2);
  assert.ok(ov.recent_exams.every((e: { title: string }) => e.title.includes('Cô An')));

  // Clean up test records for next test
  const delDraft = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/lessons/${lessonDraftA.id}`,
    headers: { cookie: adminACookie },
  });
  assert.equal(delDraft.statusCode, 200);
});

test('delete safeguards: non-empty chapter (409), empty chapter (200), published or studied lesson (409), unused draft (200)', async () => {
  const { db } = await import('../src/db/index.js');
  const { lessonProgress } = await import('../src/db/schema.js');

  // Create a fresh chapter for delete tests
  const chRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: adminBCookie },
    payload: {
      grade_id: 12,
      order_index: 2,
      symbol: 'Es',
      title: 'Ester - Lipid (Test xóa)',
      is_published: true,
    },
  });
  assert.equal(chRes.statusCode, 201);
  const chId = chRes.json().data.id as string;

  // Create a published lesson inside chId
  const pubLessonRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: adminBCookie },
    payload: {
      chapter_id: chId,
      order_index: 1,
      title: 'Bài đã xuất bản',
      content_md: 'Nội dung đã xuất bản',
      is_published: true,
    },
  });
  assert.equal(pubLessonRes.statusCode, 201);
  const pubLessonId = pubLessonRes.json().data.id as string;

  // Create a draft lesson with student progress
  const studiedDraftRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: adminBCookie },
    payload: {
      chapter_id: chId,
      order_index: 2,
      title: 'Bài nháp đã có học sinh học',
      content_md: 'Nội dung có tiến độ học',
      is_published: false,
    },
  });
  assert.equal(studiedDraftRes.statusCode, 201);
  const studiedDraftId = studiedDraftRes.json().data.id as string;

  await db.insert(lessonProgress).values({
    studentId,
    lessonId: studiedDraftId,
    status: 'in_progress',
  });

  // Create an unused draft lesson
  const unusedDraftRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/lessons',
    headers: { cookie: adminBCookie },
    payload: {
      chapter_id: chId,
      order_index: 3,
      title: 'Bài nháp chưa ai học',
      content_md: 'Nội dung nháp sạch',
      is_published: false,
    },
  });
  assert.equal(unusedDraftRes.statusCode, 201);
  const unusedDraftId = unusedDraftRes.json().data.id as string;

  // Deleting non-empty chapter must return 409 CONFLICT
  const delNonEmptyCh = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/chapters/${chId}`,
    headers: { cookie: adminBCookie },
  });
  assert.equal(delNonEmptyCh.statusCode, 409);

  // Deleting published lesson must return 409 CONFLICT
  const delPub = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/lessons/${pubLessonId}`,
    headers: { cookie: adminBCookie },
  });
  assert.equal(delPub.statusCode, 409);

  // Deleting draft lesson with student lesson_progress must return 409 CONFLICT
  const delStudied = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/lessons/${studiedDraftId}`,
    headers: { cookie: adminBCookie },
  });
  assert.equal(delStudied.statusCode, 409);

  // Deleting unused draft lesson succeeds
  const delUnused = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/lessons/${unusedDraftId}`,
    headers: { cookie: adminBCookie },
  });
  assert.equal(delUnused.statusCode, 200);
  assert.equal(delUnused.json().data.deleted, true);

  // Creating and deleting an empty own chapter succeeds
  const emptyChRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/chapters',
    headers: { cookie: adminBCookie },
    payload: {
      grade_id: 12,
      order_index: 3,
      symbol: 'Am',
      title: 'Chương rỗng để xóa',
      is_published: false,
    },
  });
  assert.equal(emptyChRes.statusCode, 201);
  const emptyChId = emptyChRes.json().data.id as string;

  const delEmptyCh = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/chapters/${emptyChId}`,
    headers: { cookie: adminBCookie },
  });
  assert.equal(delEmptyCh.statusCode, 200);
  assert.equal(delEmptyCh.json().data.deleted, true);
});
