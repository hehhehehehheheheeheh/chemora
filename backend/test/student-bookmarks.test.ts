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
let adminCookie = '';
let student1Cookie = '';
let student2Cookie = '';

let publishedChapterId = '';
let draftChapterId = '';
let publishedLessonId = '';
let draftLessonId = '';
let lessonInDraftChapterId = '';
let publishedMaterialId = '';
let draftMaterialId = '';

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
    { chapters, lessons, materials, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  const [teacher] = await db
    .insert(teachers)
    .values({
      email: 'teacher@bookmarks.test',
      username: 'teacher_bm',
      passwordHash: await hashPassword('TeacherPass#2026'),
      fullName: 'Cô Minh Anh',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });

  const [pubChapter] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: teacher!.id,
      orderIndex: 1,
      symbol: 'Ng',
      title: 'Cấu tạo nguyên tử',
      slug: 'cau-tao-nguyen-tu-bm',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  publishedChapterId = pubChapter!.id;

  const [drChapter] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: teacher!.id,
      orderIndex: 1,
      symbol: 'Cb',
      title: 'Chương nháp chưa xuất bản',
      slug: 'chuong-nhap-bm',
      isPublished: false,
    })
    .returning({ id: chapters.id });
  draftChapterId = drChapter!.id;

  const [pubLesson] = await db
    .insert(lessons)
    .values({
      chapterId: publishedChapterId,
      instructorId: teacher!.id,
      orderIndex: 1,
      title: 'Thành phần nguyên tử',
      slug: 'thanh-phan-nguyen-tu-bm',
      contentMd: '# Thành phần nguyên tử\nNội dung bài học.',
      estimatedMinutes: 20,
      isPublished: true,
    })
    .returning({ id: lessons.id });
  publishedLessonId = pubLesson!.id;

  const [drLesson] = await db
    .insert(lessons)
    .values({
      chapterId: publishedChapterId,
      instructorId: teacher!.id,
      orderIndex: 2,
      title: 'Bài nháp chưa xuất bản',
      slug: 'bai-nhap-bm',
      contentMd: '# Nháp',
      estimatedMinutes: 15,
      isPublished: false,
    })
    .returning({ id: lessons.id });
  draftLessonId = drLesson!.id;

  const [lesInDraftCh] = await db
    .insert(lessons)
    .values({
      chapterId: draftChapterId,
      instructorId: teacher!.id,
      orderIndex: 1,
      title: 'Bài thuộc chương nháp',
      slug: 'bai-chuong-nhap-bm',
      contentMd: '# Nội dung',
      estimatedMinutes: 18,
      isPublished: true,
    })
    .returning({ id: lessons.id });
  lessonInDraftChapterId = lesInDraftCh!.id;

  const [pubMat] = await db
    .insert(materials)
    .values({
      instructorId: teacher!.id,
      kind: 'outline',
      gradeId: 12,
      title: 'Đề cương ôn thi THPT Ester – Lipid',
      summary: 'Tổng hợp lý thuyết trọng tâm và bài tập mẫu.',
      pdfFilename: 'de-cuong-ester.pdf',
      pdfSizeBytes: 102400,
      isPublished: true,
    })
    .returning({ id: materials.id });
  publishedMaterialId = pubMat!.id;

  const [drMat] = await db
    .insert(materials)
    .values({
      instructorId: teacher!.id,
      kind: 'curriculum',
      gradeId: 12,
      title: 'Giáo trình nháp chưa công khai',
      summary: 'Chưa xuất bản.',
      isPublished: false,
    })
    .returning({ id: materials.id });
  draftMaterialId = drMat!.id;

  await db.insert(students).values([
    {
      email: 'student1@bookmarks.test',
      username: 'stu_bm_1',
      passwordHash: await hashPassword('StudentOne#2026'),
      fullName: 'Lê Hoàng Nam',
      gradeId: 10,
      isActive: true,
    },
    {
      email: 'student2@bookmarks.test',
      username: 'stu_bm_2',
      passwordHash: await hashPassword('StudentTwo#2026'),
      fullName: 'Phạm Khánh Linh',
      gradeId: 12,
      isActive: true,
    },
  ]);

  app = await buildApp();
  assert.equal(app.hasRoute({ method: 'GET', url: '/api/v1/student/bookmarks' }), true);
  assert.equal(
    app.hasRoute({ method: 'PUT', url: '/api/v1/student/bookmarks/:kind/:resourceId' }),
    true,
  );
  assert.equal(
    app.hasRoute({ method: 'DELETE', url: '/api/v1/student/bookmarks/:kind/:resourceId' }),
    true,
  );
  await app.ready();

  adminCookie = await loginCookie('teacher_bm', 'TeacherPass#2026', 'chemora_admin_session', '10.9.0.1');
  student1Cookie = await loginCookie('stu_bm_1', 'StudentOne#2026', 'chemora_student_session', '10.9.0.2');
  student2Cookie = await loginCookie('stu_bm_2', 'StudentTwo#2026', 'chemora_student_session', '10.9.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('bookmarks endpoints require student session and reject unauthenticated or admin cookies with 401', async () => {
  const endpoints = [
    { method: 'GET' as const, url: '/api/v1/student/bookmarks' },
    { method: 'PUT' as const, url: '/api/v1/student/bookmarks/formula/nong-do-mol' },
    { method: 'DELETE' as const, url: '/api/v1/student/bookmarks/formula/nong-do-mol' },
  ];

  for (const ep of endpoints) {
    const unauthRes = await app.inject({ method: ep.method, url: ep.url });
    assert.equal(unauthRes.statusCode, 401);
    assert.equal(unauthRes.json().error.code, 'UNAUTHORIZED');

    const adminRes = await app.inject({
      method: ep.method,
      url: ep.url,
      headers: { cookie: adminCookie },
    });
    assert.equal(adminRes.statusCode, 401);
    assert.equal(adminRes.json().error.code, 'UNAUTHORIZED');
  }
});

test('formula bookmarks support idempotent PUT, kind filtering on GET, idempotent DELETE, and strict 400 validation', async () => {
  // Invalid kind rejected with 400
  const invalidKindPut = await app.inject({
    method: 'PUT',
    url: '/api/v1/student/bookmarks/video/abc-123',
    headers: { cookie: student1Cookie },
  });
  assert.equal(invalidKindPut.statusCode, 400);
  assert.equal(invalidKindPut.json().error.code, 'VALIDATION_ERROR');

  const invalidKindGet = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=video',
    headers: { cookie: student1Cookie },
  });
  assert.equal(invalidKindGet.statusCode, 400);
  assert.equal(invalidKindGet.json().error.code, 'VALIDATION_ERROR');

  // Invalid formula slugs rejected with 400
  for (const badSlug of ['A', 'UPPER-CASE', 'has_underscore', 'bad!char', 'x']) {
    const badRes = await app.inject({
      method: 'PUT',
      url: `/api/v1/student/bookmarks/formula/${encodeURIComponent(badSlug)}`,
      headers: { cookie: student1Cookie },
    });
    assert.equal(badRes.statusCode, 400, `Expected 400 for bad formula slug: ${badSlug}`);
    assert.equal(badRes.json().error.code, 'VALIDATION_ERROR');
  }

  // First PUT saves formula bookmark
  const put1 = await app.inject({
    method: 'PUT',
    url: '/api/v1/student/bookmarks/formula/nong-do-mol',
    headers: { cookie: student1Cookie },
  });
  assert.equal(put1.statusCode, 200);
  const put1Data = put1.json().data;
  assert.equal(put1Data.kind, 'formula');
  assert.equal(put1Data.resource_id, 'nong-do-mol');
  assert.equal(put1Data.saved, true);
  assert.ok(typeof put1Data.created_at === 'string' && put1Data.created_at.length > 0);

  // Repeated PUT is idempotent and preserves created_at
  const put2 = await app.inject({
    method: 'PUT',
    url: '/api/v1/student/bookmarks/formula/nong-do-mol',
    headers: { cookie: student1Cookie },
  });
  assert.equal(put2.statusCode, 200);
  assert.equal(put2.json().data.saved, true);
  assert.equal(put2.json().data.created_at, put1Data.created_at);

  // GET filtered by kind=formula returns the saved formula
  const getFormulas = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=formula',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getFormulas.statusCode, 200);
  const formulaItems = getFormulas.json().data.items;
  assert.equal(formulaItems.length, 1);
  assert.deepEqual(formulaItems[0], {
    kind: 'formula',
    resource_id: 'nong-do-mol',
    created_at: put1Data.created_at,
  });

  // DELETE removes bookmark
  const del1 = await app.inject({
    method: 'DELETE',
    url: '/api/v1/student/bookmarks/formula/nong-do-mol',
    headers: { cookie: student1Cookie },
  });
  assert.equal(del1.statusCode, 200);
  assert.deepEqual(del1.json().data, {
    kind: 'formula',
    resource_id: 'nong-do-mol',
    saved: false,
  });

  // Repeated DELETE is idempotent
  const del2 = await app.inject({
    method: 'DELETE',
    url: '/api/v1/student/bookmarks/formula/nong-do-mol',
    headers: { cookie: student1Cookie },
  });
  assert.equal(del2.statusCode, 200);
  assert.deepEqual(del2.json().data, {
    kind: 'formula',
    resource_id: 'nong-do-mol',
    saved: false,
  });

  const getAfterDel = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=formula',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getAfterDel.statusCode, 200);
  assert.deepEqual(getAfterDel.json().data.items, []);
});

test('lesson and material bookmarks validate published visibility on PUT, enrich metadata on GET, and filter out unpublished resources', async () => {
  const { db } = await import('../src/db/index.js');
  const { chapters, lessons, materials } = await import('../src/db/schema.js');

  // Draft lesson in published chapter -> 404
  const draftLessonPut = await app.inject({
    method: 'PUT',
    url: `/api/v1/student/bookmarks/lesson/${draftLessonId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(draftLessonPut.statusCode, 404);
  assert.equal(draftLessonPut.json().error.code, 'NOT_FOUND');

  // Published lesson in draft chapter -> 404
  const draftChapterLessonPut = await app.inject({
    method: 'PUT',
    url: `/api/v1/student/bookmarks/lesson/${lessonInDraftChapterId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(draftChapterLessonPut.statusCode, 404);
  assert.equal(draftChapterLessonPut.json().error.code, 'NOT_FOUND');

  // Draft material -> 404
  const draftMaterialPut = await app.inject({
    method: 'PUT',
    url: `/api/v1/student/bookmarks/material/${draftMaterialId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(draftMaterialPut.statusCode, 404);
  assert.equal(draftMaterialPut.json().error.code, 'NOT_FOUND');

  // Non-existent resource -> 404
  const missingPut = await app.inject({
    method: 'PUT',
    url: '/api/v1/student/bookmarks/lesson/non-existent-lesson-id',
    headers: { cookie: student1Cookie },
  });
  assert.equal(missingPut.statusCode, 404);
  assert.equal(missingPut.json().error.code, 'NOT_FOUND');

  // Published lesson -> 200
  const pubLessonPut = await app.inject({
    method: 'PUT',
    url: `/api/v1/student/bookmarks/lesson/${publishedLessonId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(pubLessonPut.statusCode, 200);
  assert.equal(pubLessonPut.json().data.saved, true);

  // Published material -> 200
  const pubMaterialPut = await app.inject({
    method: 'PUT',
    url: `/api/v1/student/bookmarks/material/${publishedMaterialId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(pubMaterialPut.statusCode, 200);
  assert.equal(pubMaterialPut.json().data.saved, true);

  // GET lesson bookmarks returns enriched metadata
  const getLessons = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=lesson',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getLessons.statusCode, 200);
  const lessonItems = getLessons.json().data.items;
  assert.equal(lessonItems.length, 1);
  assert.equal(lessonItems[0].kind, 'lesson');
  assert.equal(lessonItems[0].resource_id, publishedLessonId);
  assert.deepEqual(lessonItems[0].meta, {
    title: 'Thành phần nguyên tử',
    slug: 'thanh-phan-nguyen-tu-bm',
    grade_id: 10,
    chapter_title: 'Cấu tạo nguyên tử',
    estimated_minutes: 20,
  });

  // GET material bookmarks returns enriched metadata
  const getMaterials = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=material',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getMaterials.statusCode, 200);
  const materialItems = getMaterials.json().data.items;
  assert.equal(materialItems.length, 1);
  assert.equal(materialItems[0].kind, 'material');
  assert.equal(materialItems[0].resource_id, publishedMaterialId);
  assert.deepEqual(materialItems[0].meta, {
    title: 'Đề cương ôn thi THPT Ester – Lipid',
    material_kind: 'outline',
    grade_id: 12,
    summary: 'Tổng hợp lý thuyết trọng tâm và bài tập mẫu.',
    has_pdf: true,
  });

  // Unpublishing lesson hides it from GET automatically
  db.update(lessons)
    .set({ isPublished: false })
    .where(eq(lessons.id, publishedLessonId))
    .run();

  const getAfterUnpubLesson = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=lesson',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getAfterUnpubLesson.statusCode, 200);
  assert.equal(getAfterUnpubLesson.json().data.items.length, 0);

  // Re-publish lesson, then unpublish parent chapter -> still filtered out
  db.update(lessons)
    .set({ isPublished: true })
    .where(eq(lessons.id, publishedLessonId))
    .run();
  db.update(chapters)
    .set({ isPublished: false })
    .where(eq(chapters.id, publishedChapterId))
    .run();

  const getAfterUnpubChapter = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=lesson',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getAfterUnpubChapter.statusCode, 200);
  assert.equal(getAfterUnpubChapter.json().data.items.length, 0);

  // Unpublishing material hides it from GET automatically
  db.update(materials)
    .set({ isPublished: false })
    .where(eq(materials.id, publishedMaterialId))
    .run();

  const getAfterUnpubMaterial = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks?kind=material',
    headers: { cookie: student1Cookie },
  });
  assert.equal(getAfterUnpubMaterial.statusCode, 200);
  assert.equal(getAfterUnpubMaterial.json().data.items.length, 0);

  // Restore published flags for subsequent tests
  db.update(chapters)
    .set({ isPublished: true })
    .where(eq(chapters.id, publishedChapterId))
    .run();
  db.update(materials)
    .set({ isPublished: true })
    .where(eq(materials.id, publishedMaterialId))
    .run();
});

test('bookmarks enforce strict cross-student isolation and descending created_at order', async () => {
  const { db } = await import('../src/db/index.js');
  const { studentBookmarks } = await import('../src/db/schema.js');

  // Student 1 saves a formula bookmark
  const s1Put = await app.inject({
    method: 'PUT',
    url: '/api/v1/student/bookmarks/formula/dinh-luat-faraday-dien-phan',
    headers: { cookie: student1Cookie },
  });
  assert.equal(s1Put.statusCode, 200);

  // Student 2 sees zero bookmarks initially
  const s2InitialGet = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks',
    headers: { cookie: student2Cookie },
  });
  assert.equal(s2InitialGet.statusCode, 200);
  assert.equal(s2InitialGet.json().data.items.length, 0);

  // Student 2 attempting DELETE on student 1's bookmarks does not delete student 1's rows
  const s2Del = await app.inject({
    method: 'DELETE',
    url: '/api/v1/student/bookmarks/formula/dinh-luat-faraday-dien-phan',
    headers: { cookie: student2Cookie },
  });
  assert.equal(s2Del.statusCode, 200);
  assert.equal(s2Del.json().data.saved, false);

  // Student 1 still has all 3 bookmarks (formula + lesson + material)
  // Adjust created_at timestamps explicitly to assert descending order deterministically
  const baseMs = Date.now();
  db.update(studentBookmarks)
    .set({ createdAt: new Date(baseMs - 20_000) })
    .where(eq(studentBookmarks.resourceId, publishedLessonId))
    .run();
  db.update(studentBookmarks)
    .set({ createdAt: new Date(baseMs - 10_000) })
    .where(eq(studentBookmarks.resourceId, publishedMaterialId))
    .run();
  db.update(studentBookmarks)
    .set({ createdAt: new Date(baseMs) })
    .where(eq(studentBookmarks.resourceId, 'dinh-luat-faraday-dien-phan'))
    .run();

  const s1All = await app.inject({
    method: 'GET',
    url: '/api/v1/student/bookmarks',
    headers: { cookie: student1Cookie },
  });
  assert.equal(s1All.statusCode, 200);
  const items = s1All.json().data.items as Array<{ kind: string; resource_id: string }>;
  assert.equal(items.length, 3);
  assert.deepEqual(
    items.map((item) => `${item.kind}:${item.resource_id}`),
    [
      'formula:dinh-luat-faraday-dien-phan',
      `material:${publishedMaterialId}`,
      `lesson:${publishedLessonId}`,
    ],
  );
});
