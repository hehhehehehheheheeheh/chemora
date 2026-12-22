import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { eq } from 'drizzle-orm';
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

const SAMPLE_PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
  'utf8',
);
const SAMPLE_PDF_BASE64 = SAMPLE_PDF_BYTES.toString('base64');

const UPDATED_PDF_BYTES = Buffer.from(
  '%PDF-1.7\n1 0 obj\n<< /Type /Catalog /Version /1.7 >>\nendobj\n%%EOF\n',
  'utf8',
);
const UPDATED_PDF_BASE64 = UPDATED_PDF_BYTES.toString('base64');

let app: FastifyInstance;
let closeDbFn: () => Promise<void>;
let ownerCookie = '';
let adminACookie = '';
let adminBCookie = '';
let studentCookie = '';

let adminAId = '';
let adminBId = '';
let adminAPublishedLessonId = '';
let adminADraftLessonId = '';
let adminADraftChapterLessonId = '';
let adminBLessonId = '';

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

  await db.insert(teachers).values({
    email: 'owner-mat@test.local',
    username: 'owner_mat',
    passwordHash: await hashPassword('OwnerMat#2026'),
    fullName: 'Chủ hệ thống',
    role: 'owner',
    isActive: true,
  });

  const [adminA] = await db
    .insert(teachers)
    .values({
      email: 'admin-a-mat@test.local',
      username: 'admin_a_mat',
      passwordHash: await hashPassword('AdminAMat#2026'),
      fullName: 'Cô Lan Hóa học',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminAId = adminA!.id;

  const [adminB] = await db
    .insert(teachers)
    .values({
      email: 'admin-b-mat@test.local',
      username: 'admin_b_mat',
      passwordHash: await hashPassword('AdminBMat#2026'),
      fullName: 'Thầy Nam Hóa học',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  adminBId = adminB!.id;

  await db.insert(students).values({
    email: 'student-mat@test.local',
    username: 'student_mat',
    passwordHash: await hashPassword('StudentMat#2026'),
    fullName: 'Nguyễn Minh',
    gradeId: 11,
    isActive: true,
  });

  const [pubChapterA] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: adminAId,
      orderIndex: 1,
      symbol: 'Cb',
      title: 'Cân bằng hóa học',
      slug: 'can-bang-hoa-hoc-a',
      isPublished: true,
    })
    .returning({ id: chapters.id });

  const [draftChapterA] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: adminAId,
      orderIndex: 2,
      symbol: 'Ni',
      title: 'Nitrogen và Sulfur (Nháp)',
      slug: 'nitrogen-nhap-a',
      isPublished: false,
    })
    .returning({ id: chapters.id });

  const [pubChapterB] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: adminBId,
      orderIndex: 1,
      symbol: 'Hc',
      title: 'Hydrocarbon (Thầy Nam)',
      slug: 'hydrocarbon-b',
      isPublished: true,
    })
    .returning({ id: chapters.id });

  const [lsAPub] = await db
    .insert(lessons)
    .values({
      chapterId: pubChapterA!.id,
      instructorId: adminAId,
      orderIndex: 1,
      title: 'Khái niệm cân bằng hóa học',
      slug: 'khai-niem-can-bang-hoa-hoc',
      contentMd: '# Nội dung bài học cân bằng',
      isPublished: true,
    })
    .returning({ id: lessons.id });
  adminAPublishedLessonId = lsAPub!.id;

  const [lsADraft] = await db
    .insert(lessons)
    .values({
      chapterId: pubChapterA!.id,
      instructorId: adminAId,
      orderIndex: 2,
      title: 'Cân bằng trong dung dịch nước (Nháp)',
      slug: 'can-bang-dung-dich-nuoc-nhap',
      contentMd: '# Nháp',
      isPublished: false,
    })
    .returning({ id: lessons.id });
  adminADraftLessonId = lsADraft!.id;

  const [lsADraftChapter] = await db
    .insert(lessons)
    .values({
      chapterId: draftChapterA!.id,
      instructorId: adminAId,
      orderIndex: 1,
      title: 'Đơn chất Nitrogen',
      slug: 'don-chat-nitrogen',
      contentMd: '# Nội dung Nitrogen',
      isPublished: true,
    })
    .returning({ id: lessons.id });
  adminADraftChapterLessonId = lsADraftChapter!.id;

  const [lsB] = await db
    .insert(lessons)
    .values({
      chapterId: pubChapterB!.id,
      instructorId: adminBId,
      orderIndex: 1,
      title: 'Alkane cơ bản',
      slug: 'alkane-co-ban',
      contentMd: '# Alkane',
      isPublished: true,
    })
    .returning({ id: lessons.id });
  adminBLessonId = lsB!.id;

  app = await buildApp();
  await app.ready();

  ownerCookie = await loginCookie('owner_mat', 'OwnerMat#2026', 'chemora_admin_session', '10.12.0.1');
  adminACookie = await loginCookie('admin_a_mat', 'AdminAMat#2026', 'chemora_admin_session', '10.12.0.2');
  adminBCookie = await loginCookie('admin_b_mat', 'AdminBMat#2026', 'chemora_admin_session', '10.12.0.3');
  studentCookie = await loginCookie('student_mat', 'StudentMat#2026', 'chemora_student_session', '10.12.0.4');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('owner is blocked with 403 and unauthenticated gets 401 on admin materials routes', async () => {
  const unauthPost = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    payload: {
      kind: 'curriculum',
      grade_id: 11,
      title: 'Unauthorized',
      body_md: 'Test',
    },
  });
  assert.equal(unauthPost.statusCode, 401);

  const ownerGet = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/materials',
    headers: { cookie: ownerCookie },
  });
  assert.equal(ownerGet.statusCode, 403);

  const ownerPost = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: ownerCookie },
    payload: {
      kind: 'curriculum',
      grade_id: 11,
      title: 'Owner should be forbidden',
      pdf_upload: {
        filename: 'test.pdf',
        content_type: 'application/pdf',
        base64: SAMPLE_PDF_BASE64,
      },
    },
  });
  assert.equal(ownerPost.statusCode, 403);
});

test('admin validation rejects empty content, non-PDF bytes, >10 MiB PDF, and foreign lesson ID', async () => {
  // Missing all meaningful content sources
  const emptyRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminACookie },
    payload: {
      kind: 'outline',
      grade_id: 11,
      title: 'Đề cương rỗng',
      body_md: '   ',
    },
  });
  assert.equal(emptyRes.statusCode, 400);

  // Non-PDF bytes (PNG header disguised as PDF)
  const fakePdfBase64 = Buffer.from('\x89PNG\r\n\x1a\nnot-a-pdf', 'binary').toString('base64');
  const nonPdfRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminACookie },
    payload: {
      kind: 'curriculum',
      grade_id: 11,
      title: 'Tệp giả mạo PDF',
      pdf_upload: {
        filename: 'fake.pdf',
        content_type: 'application/pdf',
        base64: fakePdfBase64,
      },
    },
  });
  assert.equal(nonPdfRes.statusCode, 400);

  // > 10 MiB decoded PDF (fits inside 15 MiB JSON bodyLimit, rejected by 10 MiB check)
  const oversizedBuf = Buffer.alloc(10 * 1024 * 1024 + 1, 0x20);
  oversizedBuf.write('%PDF-1.4\n', 0, 'ascii');
  const oversizedRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminACookie },
    payload: {
      kind: 'curriculum',
      grade_id: 11,
      title: 'Giáo trình vượt 10MB',
      pdf_upload: {
        filename: 'huge.pdf',
        content_type: 'application/pdf',
        base64: oversizedBuf.toString('base64'),
      },
    },
  });
  assert.equal(oversizedRes.statusCode, 400);

  // Foreign lesson ID in roadmap_steps
  const foreignLessonRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminACookie },
    payload: {
      kind: 'roadmap',
      grade_id: 11,
      title: 'Lộ trình chứa bài giảng của GV khác',
      roadmap_steps: [
        {
          order_index: 1,
          title: 'Bước 1',
          lesson_id: adminBLessonId,
        },
      ],
    },
  });
  assert.equal(foreignLessonRes.statusCode, 400);
});

test('full lifecycle: PDF-only curriculum, roadmap with step links, Admin B isolation, student publishing & download, and cascade delete', async () => {
  // 1. Admin A creates a PDF-only curriculum with path-traversal filename
  const createCurrRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminACookie },
    payload: {
      kind: 'curriculum',
      grade_id: 11,
      title: 'Giáo trình Hóa 11 Học kỳ I',
      summary: 'Tài liệu PDF tổng hợp toàn bộ kiến thức HK1',
      pdf_upload: {
        filename: '../../etc/Giao trinh Hoa 11.pdf',
        content_type: 'application/pdf',
        base64: SAMPLE_PDF_BASE64,
      },
    },
  });
  assert.equal(createCurrRes.statusCode, 201);
  const curr = createCurrRes.json().data;
  assert.equal(curr.kind, 'curriculum');
  assert.equal(curr.grade_id, 11);
  assert.equal(curr.has_pdf, true);
  assert.equal(curr.pdf_filename, 'Giao trinh Hoa 11.pdf');
  assert.equal(curr.pdf_size_bytes, SAMPLE_PDF_BYTES.byteLength);
  assert.equal(curr.is_published, false);

  // 2. Admin A creates a roadmap with 3 ordered steps (published lesson, draft lesson, lesson in draft chapter)
  const createRoadmapRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminACookie },
    payload: {
      kind: 'roadmap',
      grade_id: 11,
      title: 'Lộ trình chinh phục Hóa 11',
      summary: 'Các bước học tuần tự từ cân bằng đến vô cơ',
      body_md: '## Hướng dẫn sử dụng lộ trình\n\nHọc kỹ phần $\\ce{H2SO4}$ và cân bằng.',
      roadmap_steps: [
        {
          order_index: 1,
          title: 'Nắm vững cân bằng hóa học',
          summary: 'Đọc lý thuyết nền tảng',
          lesson_id: adminAPublishedLessonId,
        },
        {
          order_index: 2,
          title: 'Ôn cân bằng dung dịch (bài đang nháp)',
          lesson_id: adminADraftLessonId,
        },
        {
          order_index: 3,
          title: 'Chuyển sang Nitrogen (chương đang nháp)',
          lesson_id: adminADraftChapterLessonId,
        },
      ],
    },
  });
  assert.equal(createRoadmapRes.statusCode, 201);
  const roadmap = createRoadmapRes.json().data;
  assert.equal(roadmap.roadmap_steps.length, 3);

  // 3. Admin A list never returns raw PDF content blob bytes
  const listARes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/materials?grade=11',
    headers: { cookie: adminACookie },
  });
  assert.equal(listARes.statusCode, 200);
  const listA = listARes.json().data as Array<Record<string, unknown>>;
  assert.equal(listA.length, 2);
  for (const item of listA) {
    assert.equal('content' in item, false);
    assert.equal('base64' in item, false);
  }

  // 4. Admin B isolation: cannot list, view, edit, publish, download, or delete Admin A's material
  const listBRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/materials',
    headers: { cookie: adminBCookie },
  });
  assert.equal(listBRes.statusCode, 200);
  assert.equal(listBRes.json().data.length, 0);

  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/admin/materials/${curr.id}`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/materials/${curr.id}`,
        headers: { cookie: adminBCookie },
        payload: { title: 'Hijacked' },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/materials/${curr.id}/publish`,
        headers: { cookie: adminBCookie },
        payload: { is_published: true },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/admin/materials/${curr.id}/file`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/materials/${curr.id}`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );

  // 5. PUT keeps existing PDF when pdf_upload omitted, and rejects removing PDF if no other content
  const keepPdfRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/materials/${curr.id}`,
    headers: { cookie: adminACookie },
    payload: {
      title: 'Giáo trình Hóa 11 Học kỳ I (Bản mới)',
    },
  });
  assert.equal(keepPdfRes.statusCode, 200);
  assert.equal(keepPdfRes.json().data.has_pdf, true);
  assert.equal(keepPdfRes.json().data.pdf_filename, 'Giao trinh Hoa 11.pdf');

  const removeOnlyPdfRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/materials/${curr.id}`,
    headers: { cookie: adminACookie },
    payload: {
      remove_pdf: true,
    },
  });
  assert.equal(removeOnlyPdfRes.statusCode, 400);

  // Replace PDF on PUT
  const replacePdfRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/materials/${curr.id}`,
    headers: { cookie: adminACookie },
    payload: {
      pdf_upload: {
        filename: 'Giao-trinh-11-v2.pdf',
        content_type: 'application/pdf',
        base64: UPDATED_PDF_BASE64,
      },
    },
  });
  assert.equal(replacePdfRes.statusCode, 200);
  assert.equal(replacePdfRes.json().data.pdf_filename, 'Giao-trinh-11-v2.pdf');
  assert.equal(replacePdfRes.json().data.pdf_size_bytes, UPDATED_PDF_BYTES.byteLength);

  // Strict publish validation rejects extra keys
  const badPublishRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/admin/materials/${curr.id}/publish`,
    headers: { cookie: adminACookie },
    payload: { is_published: true, extra: 'nope' },
  });
  assert.equal(badPublishRes.statusCode, 400);

  // 6. Student cannot see draft materials or download draft PDF
  const studentListDraft = await app.inject({
    method: 'GET',
    url: '/api/v1/student/materials',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentListDraft.statusCode, 200);
  assert.equal(studentListDraft.json().data.length, 0);

  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/student/materials/${curr.id}`,
        headers: { cookie: studentCookie },
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/student/materials/${curr.id}/file`,
        headers: { cookie: studentCookie },
      })
    ).statusCode,
    404,
  );

  // 7. Admin A publishes both curriculum and roadmap
  assert.equal(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/materials/${curr.id}/publish`,
        headers: { cookie: adminACookie },
        payload: { is_published: true },
      })
    ).statusCode,
    200,
  );
  assert.equal(
    (
      await app.inject({
        method: 'PATCH',
        url: `/api/v1/admin/materials/${roadmap.id}/publish`,
        headers: { cookie: adminACookie },
        payload: { is_published: true },
      })
    ).statusCode,
    200,
  );

  // 8. Student lists published materials (sees instructor_name, never email/username/blob)
  const studentListPub = await app.inject({
    method: 'GET',
    url: '/api/v1/student/materials?grade=11',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentListPub.statusCode, 200);
  const studentItems = studentListPub.json().data as Array<Record<string, unknown>>;
  assert.equal(studentItems.length, 2);
  for (const item of studentItems) {
    assert.equal(item.instructor_name, 'Cô Lan Hóa học');
    assert.equal('email' in item, false);
    assert.equal('username' in item, false);
    assert.equal('instructor_email' in item, false);
    assert.equal('base64' in item, false);
    assert.equal('content' in item, false);
  }

  // Filter by kind works
  const studentRoadmapsOnly = await app.inject({
    method: 'GET',
    url: '/api/v1/student/materials?grade=11&kind=roadmap',
    headers: { cookie: studentCookie },
  });
  assert.equal(studentRoadmapsOnly.statusCode, 200);
  assert.equal(studentRoadmapsOnly.json().data.length, 1);

  // 9. Student reads roadmap detail: step 1 has lesson_slug + lesson_title; steps 2 & 3 omit link cleanly
  const studentRoadmapRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/materials/${roadmap.id}`,
    headers: { cookie: studentCookie },
  });
  assert.equal(studentRoadmapRes.statusCode, 200);
  const studentRoadmap = studentRoadmapRes.json().data;
  assert.equal(studentRoadmap.instructor_name, 'Cô Lan Hóa học');
  assert.equal(studentRoadmap.roadmap_steps.length, 3);
  assert.equal(studentRoadmap.roadmap_steps[0].lesson_slug, 'khai-niem-can-bang-hoa-hoc');
  assert.equal(studentRoadmap.roadmap_steps[0].lesson_title, 'Khái niệm cân bằng hóa học');
  assert.equal(studentRoadmap.roadmap_steps[1].lesson_slug, undefined);
  assert.equal(studentRoadmap.roadmap_steps[1].lesson_title, undefined);
  assert.equal(studentRoadmap.roadmap_steps[2].lesson_slug, undefined);
  assert.equal(studentRoadmap.roadmap_steps[2].lesson_title, undefined);

  // 10. Student downloads exact PDF bytes
  const downloadRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/materials/${curr.id}/file`,
    headers: { cookie: studentCookie },
  });
  assert.equal(downloadRes.statusCode, 200);
  const fileData = downloadRes.json().data;
  assert.equal(fileData.filename, 'Giao-trinh-11-v2.pdf');
  assert.equal(fileData.content_type, 'application/pdf');
  assert.equal(fileData.size_bytes, UPDATED_PDF_BYTES.byteLength);
  assert.equal(
    Buffer.from(fileData.base64, 'base64').equals(UPDATED_PDF_BYTES),
    true,
  );

  // Admin can also download own PDF
  const adminDownloadRes = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/materials/${curr.id}/file`,
    headers: { cookie: adminACookie },
  });
  assert.equal(adminDownloadRes.statusCode, 200);
  assert.equal(
    Buffer.from(adminDownloadRes.json().data.base64, 'base64').equals(UPDATED_PDF_BYTES),
    true,
  );

  // 11. Admin A deletes curriculum -> cascades material_files
  const deleteRes = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/materials/${curr.id}`,
    headers: { cookie: adminACookie },
  });
  assert.equal(deleteRes.statusCode, 200);
  assert.equal(deleteRes.json().data.deleted, true);

  const { db } = await import('../src/db/index.js');
  const { materialFiles } = await import('../src/db/schema.js');
  const leftoverFiles = await db
    .select({ materialId: materialFiles.materialId })
    .from(materialFiles)
    .where(eq(materialFiles.materialId, curr.id));
  assert.equal(leftoverFiles.length, 0);
});
