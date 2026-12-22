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
let publishedChapter10Id = '';
let publishedChapter12Id = '';
let unpublishedChapter10Id = '';

const SECRET_PROMPT_SENTINEL = 'BI_MAT_CAU_HOI_KIEM_TRA_TUYET_DOI_KHONG_LO_99182';
const SECRET_EXPLANATION_SENTINEL = 'LOI_GIAI_BI_MAT_TUTOR_KHONG_DUOC_PHEP_HIEN_77412';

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

  const [admin] = await db
    .insert(teachers)
    .values({
      email: 'teacher-tutor@test.local',
      username: 'teacher_tutor',
      passwordHash: await hashPassword('TeacherTutor#2026'),
      fullName: 'Thầy Quang Hải',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });

  const [pubCh10] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: admin!.id,
      orderIndex: 1,
      symbol: 'Ng',
      title: 'Cấu tạo nguyên tử',
      slug: 'cau-tao-nguyen-tu-tutor',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  publishedChapter10Id = pubCh10!.id;

  const [pubCh12] = await db
    .insert(chapters)
    .values({
      gradeId: 12,
      instructorId: admin!.id,
      orderIndex: 1,
      symbol: 'Dp',
      title: 'Pin điện và điện phân',
      slug: 'pin-dien-va-dien-phan-tutor',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  publishedChapter12Id = pubCh12!.id;

  const [unpubCh10] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: admin!.id,
      orderIndex: 2,
      symbol: 'An',
      title: 'Chương bản nháp chưa xuất bản',
      slug: 'chuong-chua-xuat-ban-tutor',
      isPublished: false,
    })
    .returning({ id: chapters.id });
  unpublishedChapter10Id = unpubCh10!.id;

  await db.insert(lessons).values([
    {
      chapterId: publishedChapter10Id,
      instructorId: admin!.id,
      orderIndex: 1,
      title: 'Thành phần nguyên tử và lớp vỏ electron',
      slug: 'thanh-phan-nguyen-tu-tutor',
      summary: 'Tìm hiểu hạt nhân proton, neutron và cấu trúc lớp vỏ electron.',
      contentMd:
        '# Thành phần nguyên tử\n\nNguyên tử gồm **hạt nhân** mang điện tích dương ($\\ce{p, n}$) và <b>lớp vỏ</b> chứa electron mang điện âm.',
      lessonKind: 'curriculum',
      isPublished: true,
    },
    {
      chapterId: publishedChapter12Id,
      instructorId: admin!.id,
      orderIndex: 1,
      title: 'Nguyên tắc điện phân dung dịch và ứng dụng thực tiễn',
      slug: 'nguyen-tac-dien-phan-tutor',
      summary: 'Tổng hợp thứ tự điện phân ở cathode, anode và định luật Faraday.',
      contentMd:
        '## Điện phân dung dịch\n\nTại cathode xảy ra quá trình khử ion kim loại; tại anode xảy ra quá trình oxi hóa.',
      lessonKind: 'everyday',
      isPublished: true,
    },
    {
      chapterId: publishedChapter10Id,
      instructorId: admin!.id,
      orderIndex: 2,
      title: 'Bài nháp ẩn về nguyên tử ZZZ_DRAFT_LESSON',
      slug: 'bai-nhap-an-tutor',
      summary: 'Nội dung nháp chưa xuất bản về cấu tạo nguyên tử ZZZ_DRAFT_LESSON.',
      contentMd: 'Nội dung nháp ZZZ_DRAFT_LESSON không bao giờ được hiển thị cho học sinh.',
      lessonKind: 'curriculum',
      isPublished: false,
    },
    {
      chapterId: unpublishedChapter10Id,
      instructorId: admin!.id,
      orderIndex: 1,
      title: 'Bài đã xuất bản trong chương ẩn ZZZ_HIDDEN_CHAPTER',
      slug: 'bai-trong-chuong-an-tutor',
      summary: 'Chứa từ khóa cấu tạo nguyên tử nhưng thuộc chương chưa xuất bản ZZZ_HIDDEN_CHAPTER.',
      contentMd: 'Nội dung ZZZ_HIDDEN_CHAPTER thuộc chương chưa xuất bản.',
      lessonKind: 'curriculum',
      isPublished: true,
    },
  ]);

  await db.insert(students).values([
    {
      email: 'stu1@tutor.test',
      username: 'stu_tutor_1',
      passwordHash: await hashPassword('StudentTutor1#2026'),
      fullName: 'Nguyễn Minh Quân',
      gradeId: 10,
      isActive: true,
    },
    {
      email: 'stu2@tutor.test',
      username: 'stu_tutor_2',
      passwordHash: await hashPassword('StudentTutor2#2026'),
      fullName: 'Trần Gia Hân',
      gradeId: 12,
      isActive: true,
    },
  ]);

  app = await buildApp();
  await app.ready();

  adminCookie = await loginCookie('teacher_tutor', 'TeacherTutor#2026', 'chemora_admin_session', '10.12.0.1');
  student1Cookie = await loginCookie('stu_tutor_1', 'StudentTutor1#2026', 'chemora_student_session', '10.12.0.2');
  student2Cookie = await loginCookie('stu_tutor_2', 'StudentTutor2#2026', 'chemora_student_session', '10.12.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('auth guard: unauthenticated and admin cookie are rejected with 401 on POST /api/v1/student/tutor', async () => {
  const unauthRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    payload: { query: 'nguyên tử' },
  });
  assert.equal(unauthRes.statusCode, 401);

  const adminRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: adminCookie },
    payload: { query: 'nguyên tử' },
  });
  assert.equal(adminRes.statusCode, 401);
});

test('validation: rejects empty, 1-char, >300-char queries and invalid grades with 400', async () => {
  const invalidPayloads = [
    { query: '' },
    { query: '   ' },
    { query: 'a' },
    { query: '  b  ' },
    { query: 'x'.repeat(301) },
    { query: 'nguyên tử', grade: 9 },
    { query: 'nguyên tử', grade: 13 },
  ];

  for (const payload of invalidPayloads) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/student/tutor',
      headers: { cookie: student1Cookie },
      payload,
    });
    assert.equal(res.statusCode, 400, `Expected 400 for payload ${JSON.stringify(payload)}`);
  }
});

test('published-only gating, accent-insensitive Vietnamese search, grade filter, and honest empty match', async () => {
  // 1) Accent-insensitive query matches published lesson under published chapter, strips Markdown/HTML
  const resAtom = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'cau tao nguyen tu' },
  });
  assert.equal(resAtom.statusCode, 200);
  const dataAtom = resAtom.json().data;
  assert.equal(dataAtom.mode, 'local_grounded_lookup');
  assert.equal(dataAtom.is_generative_ai, false);
  assert.ok(dataAtom.disclaimer.includes('không phải AI tạo sinh'));
  assert.equal(dataAtom.grade_filter, null);
  assert.ok(Array.isArray(dataAtom.study_steps) && dataAtom.study_steps.length >= 3);
  assert.equal(dataAtom.lesson_matches.length, 1);
  assert.equal(dataAtom.lesson_matches[0].slug, 'thanh-phan-nguyen-tu-tutor');
  assert.equal(dataAtom.lesson_matches[0].url, '/app/lessons/thanh-phan-nguyen-tu-tutor');
  assert.equal(dataAtom.lesson_matches[0].grade_id, 10);
  assert.equal(dataAtom.lesson_matches[0].snippet.includes('<b>'), false);

  // Draft lesson and lesson inside unpublished chapter MUST NEVER appear
  assert.equal(resAtom.body.includes('ZZZ_DRAFT_LESSON'), false);
  assert.equal(resAtom.body.includes('ZZZ_HIDDEN_CHAPTER'), false);

  // Direct queries for draft or unpublished-chapter tokens MUST return 0 lessons
  const resDraftProbe = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'ZZZ_DRAFT_LESSON' },
  });
  assert.equal(resDraftProbe.statusCode, 200);
  assert.equal(resDraftProbe.json().data.lesson_matches.length, 0);

  const resHiddenChapterProbe = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'ZZZ_HIDDEN_CHAPTER' },
  });
  assert.equal(resHiddenChapterProbe.statusCode, 200);
  assert.equal(resHiddenChapterProbe.json().data.lesson_matches.length, 0);

  // 2) đ/Đ normalization + grade filter
  const resGrade12 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'dien phan', grade: 12 },
  });
  assert.equal(resGrade12.statusCode, 200);
  const data12 = resGrade12.json().data;
  assert.equal(data12.grade_filter, 12);
  assert.equal(data12.lesson_matches.length, 1);
  assert.equal(data12.lesson_matches[0].slug, 'nguyen-tac-dien-phan-tutor');
  assert.equal(data12.lesson_matches[0].lesson_kind, 'everyday');

  const resGrade10WrongFilter = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'dien phan', grade: 10 },
  });
  assert.equal(resGrade10WrongFilter.statusCode, 200);
  assert.equal(resGrade10WrongFilter.json().data.lesson_matches.length, 0);

  // 2b) Regression: accent-insensitive 2-token phrases & single token must not false-match isolated syllables
  const resNguyenTu = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'nguyen tu' },
  });
  assert.equal(resNguyenTu.statusCode, 200);
  assert.equal(resNguyenTu.json().data.lesson_matches.length, 1);
  assert.equal(resNguyenTu.json().data.lesson_matches[0].slug, 'thanh-phan-nguyen-tu-tutor');

  const resDienPhanUnfiltered = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'dien phan' },
  });
  assert.equal(resDienPhanUnfiltered.statusCode, 200);
  assert.equal(resDienPhanUnfiltered.json().data.lesson_matches.length, 1);
  assert.equal(resDienPhanUnfiltered.json().data.lesson_matches[0].slug, 'nguyen-tac-dien-phan-tutor');

  const resElectronSingle = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'electron' },
  });
  assert.equal(resElectronSingle.statusCode, 200);
  assert.equal(resElectronSingle.json().data.lesson_matches.length, 1);
  assert.equal(resElectronSingle.json().data.lesson_matches[0].slug, 'thanh-phan-nguyen-tu-tutor');

  // 3) Honest empty match when query matches nothing
  const resEmpty = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'quark sieu day khong ton tai 98765' },
  });
  assert.equal(resEmpty.statusCode, 200);
  const emptyData = resEmpty.json().data;
  assert.deepEqual(emptyData.lesson_matches, []);
  assert.deepEqual(emptyData.mistake_topics, []);
  assert.ok(Array.isArray(emptyData.study_steps) && emptyData.study_steps.length >= 3);
});

test('active-attempt gate (practice & timed with lazy expiry finalization) + own mistake topic isolation without answer/prompt leaks', async () => {
  const { db } = await import('../src/db/index.js');
  const { examAttempts, questions } = await import('../src/db/schema.js');

  // Create practice exam (grade 10)
  const practiceExamRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Đề luyện tập Cấu tạo nguyên tử (Tutor test)',
      grade_id: 10,
      chapter_id: publishedChapter10Id,
      category: 'practice',
      duration_minutes: 30,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'medium',
          points: 10,
          content_json: {
            prompt_md: `Hạt nào mang điện dương? (${SECRET_PROMPT_SENTINEL})`,
            options: [
              { id: 'A', text_md: 'Proton' },
              { id: 'B', text_md: 'Electron' },
              { id: 'C', text_md: 'Neutron' },
              { id: 'D', text_md: 'Photon' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
          explanation_md: `Proton mang điện tích dương. ${SECRET_EXPLANATION_SENTINEL}`,
        },
      ],
    },
  });
  assert.equal(practiceExamRes.statusCode, 201);
  const practiceExam = practiceExamRes.json().data;
  const practiceQuestion = practiceExam.questions[0];

  db.update(questions)
    .set({ tags: ['Cấu tạo nguyên tử'] })
    .where(eq(questions.id, practiceQuestion.id))
    .run();

  // Create timed chapter_test exam (grade 12)
  const timedExamRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminCookie },
    payload: {
      title: 'Đề kiểm tra Điện phân (Timed Tutor test)',
      grade_id: 12,
      chapter_id: publishedChapter12Id,
      category: 'chapter_test',
      duration_minutes: 15,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'hard',
          points: 10,
          content_json: {
            prompt_md: `Ở cathode xảy ra quá trình nào? (${SECRET_PROMPT_SENTINEL})`,
            options: [
              { id: 'A', text_md: 'Sự khử' },
              { id: 'B', text_md: 'Sự oxi hóa' },
              { id: 'C', text_md: 'Sự bay hơi' },
              { id: 'D', text_md: 'Sự đông đặc' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
          explanation_md: `Tại cathode luôn xảy ra sự khử. ${SECRET_EXPLANATION_SENTINEL}`,
        },
      ],
    },
  });
  assert.equal(timedExamRes.statusCode, 201);
  const timedExam = timedExamRes.json().data;
  const timedQuestion = timedExam.questions[0];

  db.update(questions)
    .set({ tags: ['Điện phân dung dịch'] })
    .where(eq(questions.id, timedQuestion.id))
    .run();

  // 1) Student 1 starts an active PRACTICE attempt -> Tutor MUST block with 409 ACTIVE_ATTEMPT_IN_PROGRESS
  const startPracticeRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${practiceExam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(startPracticeRes.statusCode, 201);
  const practiceAttemptId = startPracticeRes.json().data.attempt_id;

  const blockedPracticeRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'Cấu tạo nguyên tử' },
  });
  assert.equal(blockedPracticeRes.statusCode, 409);
  assert.equal(blockedPracticeRes.json().error.code, 'ACTIVE_ATTEMPT_IN_PROGRESS');

  // Student 2 is NOT blocked while Student 1 has an active attempt
  const stu2Unaffected = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student2Cookie },
    payload: { query: 'Cấu tạo nguyên tử' },
  });
  assert.equal(stu2Unaffected.statusCode, 200);
  assert.equal(stu2Unaffected.json().data.mistake_topics.length, 0);

  // Student 1 submits the practice attempt with a WRONG answer ('B') -> now Tutor succeeds and shows own mistake topic!
  const submitPracticeRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${practiceAttemptId}/submit`,
    headers: { cookie: student1Cookie },
    payload: {
      answers: [{ question_id: practiceQuestion.id, value: 'B' }],
    },
  });
  assert.equal(submitPracticeRes.statusCode, 200);

  const afterPracticeRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'cau tao nguyen tu' },
  });
  assert.equal(afterPracticeRes.statusCode, 200);
  const afterPracticeData = afterPracticeRes.json().data;
  assert.equal(afterPracticeData.mistake_topics.length, 1);
  assert.equal(afterPracticeData.mistake_topics[0].topic, 'Cấu tạo nguyên tử');
  assert.equal(afterPracticeData.mistake_topics[0].grade_id, 10);
  assert.equal(afterPracticeData.mistake_topics[0].mistake_count, 1);
  assert.equal(afterPracticeData.mistake_topics[0].unresolved_count, 1);
  assert.equal(
    afterPracticeData.mistake_topics[0].url,
    `/app/library/mistakes?grade=10&topic=${encodeURIComponent('Cấu tạo nguyên tử')}`,
  );

  // Strict no-leak assertions on raw JSON body
  assert.equal(afterPracticeRes.body.includes('answer_key'), false);
  assert.equal(afterPracticeRes.body.includes('correct_option'), false);
  assert.equal(afterPracticeRes.body.includes('explanation_md'), false);
  assert.equal(afterPracticeRes.body.includes(SECRET_PROMPT_SENTINEL), false);
  assert.equal(afterPracticeRes.body.includes(SECRET_EXPLANATION_SENTINEL), false);

  // Cross-student isolation: Student 2 must NOT see Student 1's mistake topic
  const stu2AfterStu1Mistake = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student2Cookie },
    payload: { query: 'Cấu tạo nguyên tử' },
  });
  assert.equal(stu2AfterStu1Mistake.statusCode, 200);
  assert.deepEqual(stu2AfterStu1Mistake.json().data.mistake_topics, []);

  // 2) Timed exam gate + lazy expiry finalization:
  // Student 1 starts an active TIMED chapter_test attempt
  const startTimedRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${timedExam.id}/attempts`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(startTimedRes.statusCode, 201);
  const timedAttemptId = startTimedRes.json().data.attempt_id;

  // Save a wrong draft answer ('B') before expiry
  const draftTimedRes = await app.inject({
    method: 'PATCH',
    url: `/api/v1/student/attempts/${timedAttemptId}/draft`,
    headers: { cookie: student1Cookie },
    payload: { answers: { [timedQuestion.id]: 'B' } },
  });
  assert.equal(draftTimedRes.statusCode, 200);

  // While unexpired, Tutor MUST block with 409 ACTIVE_ATTEMPT_IN_PROGRESS
  const blockedTimedRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'điện phân' },
  });
  assert.equal(blockedTimedRes.statusCode, 409);
  assert.equal(blockedTimedRes.json().error.code, 'ACTIVE_ATTEMPT_IN_PROGRESS');

  // Force expiresAt into the past -> Tutor lazily finalizes the expired timed attempt and succeeds with 200!
  db.update(examAttempts)
    .set({ expiresAt: new Date(Date.now() - 60_000) })
    .where(eq(examAttempts.id, timedAttemptId))
    .run();

  const afterExpiryRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/tutor',
    headers: { cookie: student1Cookie },
    payload: { query: 'dien phan', grade: 12 },
  });
  assert.equal(afterExpiryRes.statusCode, 200);
  const afterExpiryData = afterExpiryRes.json().data;
  assert.equal(afterExpiryData.lesson_matches.length, 1);
  assert.equal(afterExpiryData.mistake_topics.length, 1);
  assert.equal(afterExpiryData.mistake_topics[0].topic, 'Điện phân dung dịch');
  assert.equal(afterExpiryData.mistake_topics[0].grade_id, 12);
  assert.equal(afterExpiryRes.body.includes('answer_key'), false);
  assert.equal(afterExpiryRes.body.includes('correct_option'), false);
  assert.equal(afterExpiryRes.body.includes('explanation_md'), false);
  assert.equal(afterExpiryRes.body.includes(SECRET_PROMPT_SENTINEL), false);

  // Confirm DB attempt was genuinely finalized via finalizeExpiredTimedAttemptIfNeeded
  const [finalizedRow] = await db
    .select({
      status: examAttempts.status,
      isOvertime: examAttempts.isOvertime,
    })
    .from(examAttempts)
    .where(eq(examAttempts.id, timedAttemptId));
  assert.equal(finalizedRow?.status, 'submitted');
  assert.equal(finalizedRow?.isOvertime, true);
});
