import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '60';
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
let studentCookie = '';
let adminAChapterGrade10Id = '';
let adminAChapterGrade11Id = '';
let adminBChapterGrade10Id = '';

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

function buildMcqBankPayload(overrides: Record<string, unknown> = {}) {
  return {
    grade_id: 10,
    chapter_id: adminAChapterGrade10Id,
    topic: 'Cấu tạo nguyên tử',
    type: 'mcq',
    difficulty: 'easy',
    default_points: 1,
    content_json: {
      prompt_md: 'Nguyên tố nào có số hiệu nguyên tử $Z = 8$?',
      options: [
        { id: 'A', text_md: '$\\ce{N}$' },
        { id: 'B', text_md: '$\\ce{O}$' },
        { id: 'C', text_md: '$\\ce{F}$' },
        { id: 'D', text_md: '$\\ce{C}$' },
      ],
    },
    answer_key_json: { correct_option: 'B' },
    explanation_md: 'Oxi ($\\ce{O}$) có $Z = 8$.',
    ...overrides,
  };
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
    email: 'owner@qbank.test',
    username: 'owner_qbank',
    passwordHash: await hashPassword('OwnerPass#2026'),
    fullName: 'Chủ hệ thống',
    role: 'owner',
    isActive: true,
  });

  const [adminA] = await db
    .insert(teachers)
    .values({
      email: 'admin-a@qbank.test',
      username: 'admin_qbank_a',
      passwordHash: await hashPassword('AdminAPass#2026'),
      fullName: 'Cô Mai',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });

  const [adminB] = await db
    .insert(teachers)
    .values({
      email: 'admin-b@qbank.test',
      username: 'admin_qbank_b',
      passwordHash: await hashPassword('AdminBPass#2026'),
      fullName: 'Thầy Nam',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });

  const [chA10] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminA!.id,
      orderIndex: 1,
      symbol: 'At',
      title: 'Cấu tạo nguyên tử',
      slug: 'qbank-chuong-a-10',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  adminAChapterGrade10Id = chA10!.id;

  const [chA11] = await db
    .insert(chapters)
    .values({
      gradeId: 11,
      instructorId: adminA!.id,
      orderIndex: 1,
      symbol: 'Cb',
      title: 'Cân bằng hóa học',
      slug: 'qbank-chuong-a-11',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  adminAChapterGrade11Id = chA11!.id;

  const [chB10] = await db
    .insert(chapters)
    .values({
      gradeId: 10,
      instructorId: adminB!.id,
      orderIndex: 1,
      symbol: 'Lk',
      title: 'Liên kết hóa học (Thầy Nam)',
      slug: 'qbank-chuong-b-10',
      isPublished: true,
    })
    .returning({ id: chapters.id });
  adminBChapterGrade10Id = chB10!.id;

  await db.insert(students).values({
    email: 'student@qbank.test',
    username: 'stu_qbank_1',
    passwordHash: await hashPassword('StudentOne#2026'),
    fullName: 'Lê Minh Anh',
    gradeId: 10,
    isActive: true,
  });

  app = await buildApp();
  assert.equal(app.hasRoute({ method: 'GET', url: '/api/v1/admin/question-bank' }), true);
  await app.ready();

  ownerCookie = await loginCookie('owner_qbank', 'OwnerPass#2026', 'chemora_admin_session', '10.9.0.1');
  adminACookie = await loginCookie('admin_qbank_a', 'AdminAPass#2026', 'chemora_admin_session', '10.9.0.2');
  adminBCookie = await loginCookie('admin_qbank_b', 'AdminBPass#2026', 'chemora_admin_session', '10.9.0.3');
  studentCookie = await loginCookie('stu_qbank_1', 'StudentOne#2026', 'chemora_student_session', '10.9.0.4');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('RBAC: owner and student receive 403/401 on all /api/v1/admin/question-bank endpoints', async () => {
  const endpoints: Array<{ method: 'GET' | 'POST' | 'PUT' | 'DELETE'; url: string; payload?: unknown }> = [
    { method: 'GET', url: '/api/v1/admin/question-bank' },
    { method: 'POST', url: '/api/v1/admin/question-bank', payload: buildMcqBankPayload() },
    { method: 'PUT', url: '/api/v1/admin/question-bank/some-id', payload: buildMcqBankPayload() },
    { method: 'DELETE', url: '/api/v1/admin/question-bank/some-id' },
    { method: 'POST', url: '/api/v1/admin/question-bank/import', payload: { items: [buildMcqBankPayload()] } },
    {
      method: 'POST',
      url: '/api/v1/admin/question-bank/sample',
      payload: { grade_id: 10, know_count: 1, understand_count: 0, apply_count: 0 },
    },
  ];

  for (const ep of endpoints) {
    const ownerRes = await app.inject({
      method: ep.method,
      url: ep.url,
      headers: { cookie: ownerCookie },
      payload: ep.payload,
    });
    assert.equal(ownerRes.statusCode, 403, `Owner must get 403 on ${ep.method} ${ep.url}`);

    const studentRes = await app.inject({
      method: ep.method,
      url: ep.url,
      headers: { cookie: studentCookie },
      payload: ep.payload,
    });
    assert.equal(
      studentRes.statusCode === 401 || studentRes.statusCode === 403,
      true,
      `Student must be rejected on ${ep.method} ${ep.url}, got ${studentRes.statusCode}`,
    );
  }
});

test('validation errors & atomic bulk import rollback', async () => {
  // Bad grade
  const badGrade = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({ grade_id: 9 }),
  });
  assert.equal(badGrade.statusCode, 400);

  // Foreign chapter
  const foreignChapter = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({ chapter_id: adminBChapterGrade10Id }),
  });
  assert.equal(foreignChapter.statusCode, 400);

  // Mismatched grade chapter (grade 10 item pointing to grade 11 chapter)
  const mismatchedChapter = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({ grade_id: 10, chapter_id: adminAChapterGrade11Id }),
  });
  assert.equal(mismatchedChapter.statusCode, 400);

  // Empty topic
  const emptyTopic = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({ topic: '   ' }),
  });
  assert.equal(emptyTopic.statusCode, 400);

  // Invalid answer key (correct_option not in options)
  const badAnswerKey = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({ answer_key_json: { correct_option: 'F' } }),
  });
  assert.equal(badAnswerKey.statusCode, 400);

  // >100 items bulk import rejected
  const overLimitItems = Array.from({ length: 101 }, (_, i) =>
    buildMcqBankPayload({
      content_json: {
        prompt_md: `Câu vượt giới hạn ${i + 1}`,
        options: [
          { id: 'A', text_md: 'A' },
          { id: 'B', text_md: 'B' },
        ],
      },
      answer_key_json: { correct_option: 'A' },
    }),
  );
  const overLimitRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/import',
    headers: { cookie: adminACookie },
    payload: { items: overLimitItems },
  });
  assert.equal(overLimitRes.statusCode, 400);

  // Atomic bulk import: item #2 invalid schema -> 0 items inserted
  const atomicSchemaFailRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/import',
    headers: { cookie: adminACookie },
    payload: {
      items: [
        buildMcqBankPayload({ topic: 'Nguyên tử hợp lệ' }),
        buildMcqBankPayload({ answer_key_json: { correct_option: 'E' } }),
      ],
    },
  });
  assert.equal(atomicSchemaFailRes.statusCode, 400);

  // Atomic bulk import: item #2 has foreign chapter -> 0 items inserted
  const atomicChapterFailRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/import',
    headers: { cookie: adminACookie },
    payload: {
      items: [
        buildMcqBankPayload({ topic: 'Nguyên tử hợp lệ 2' }),
        buildMcqBankPayload({ chapter_id: adminBChapterGrade10Id }),
      ],
    },
  });
  assert.equal(atomicChapterFailRes.statusCode, 400);

  const listAfterFailedImport = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
  });
  assert.equal(listAfterFailedImport.statusCode, 200);
  assert.equal(listAfterFailedImport.json().data.items.length, 0);
});

test('strict teacher isolation, filtering, search, and matrix sampling without replacement', async () => {
  // Admin A imports 5 items across know (easy), understand (medium), apply (hard + expert)
  const importRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/import',
    headers: { cookie: adminACookie },
    payload: {
      items: [
        buildMcqBankPayload({
          topic: 'Cấu tạo nguyên tử',
          difficulty: 'easy',
          content_json: {
            prompt_md: 'Hạt mang điện tích dương trong hạt nhân là gì?',
            options: [
              { id: 'A', text_md: 'Proton' },
              { id: 'B', text_md: 'Neutron' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
        }),
        buildMcqBankPayload({
          topic: 'Cấu tạo nguyên tử',
          difficulty: 'easy',
          content_json: {
            prompt_md: 'Số electron tối đa trên phân lớp $p$ là bao nhiêu?',
            options: [
              { id: 'A', text_md: '2' },
              { id: 'B', text_md: '6' },
            ],
          },
          answer_key_json: { correct_option: 'B' },
        }),
        {
          grade_id: 10,
          chapter_id: adminAChapterGrade10Id,
          topic: 'Cấu tạo nguyên tử',
          type: 'true_false_4',
          difficulty: 'medium',
          default_points: 1,
          content_json: {
            prompt_md: 'Xét nguyên tử $\\ce{^{23}_{11}Na}$:',
            statements: [
              { id: 'a', text_md: 'Có 11 proton.' },
              { id: 'b', text_md: 'Có 11 neutron.' },
              { id: 'c', text_md: 'Có 1 electron lớp ngoài cùng.' },
              { id: 'd', text_md: 'Thuộc chu kì 3.' },
            ],
          },
          answer_key_json: { answers: { a: true, b: false, c: true, d: true } },
          explanation_md: 'Số neutron = 23 - 11 = 12.',
        },
        {
          grade_id: 10,
          chapter_id: adminAChapterGrade10Id,
          topic: 'Cấu tạo nguyên tử',
          type: 'short_calc',
          difficulty: 'hard',
          default_points: 1.5,
          content_json: {
            prompt_md: 'Tính nguyên tử khối trung bình của Clo (75% $\\ce{^{35}Cl}$, 25% $\\ce{^{37}Cl}$).',
            unit: 'amu',
          },
          answer_key_json: { expected_value: 35.5, tolerance: 0.05 },
          explanation_md: '$\\overline{A} = 35 \\times 0.75 + 37 \\times 0.25 = 35.5$.',
        },
        {
          grade_id: 10,
          chapter_id: adminAChapterGrade10Id,
          topic: 'Liên kết hóa học',
          type: 'short_calc',
          difficulty: 'expert',
          default_points: 2,
          content_json: {
            prompt_md: 'Tính tổng số hạt cơ bản trong ion $\\ce{Al^{3+}}$ biết $Z=13, N=14$.',
          },
          answer_key_json: { expected_value: 37, tolerance: 0 },
          explanation_md: '13p + 14n + 10e = 37.',
        },
      ],
    },
  });
  assert.equal(importRes.statusCode, 201);
  const imported = importRes.json().data;
  assert.equal(imported.imported_count, 5);
  assert.equal(imported.items.length, 5);

  const firstItemId = imported.items[0].id as string;

  // Admin B creates 1 item in grade 10
  const adminBCreate = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminBCookie },
    payload: buildMcqBankPayload({
      chapter_id: adminBChapterGrade10Id,
      topic: 'Chuyên đề riêng của Thầy Nam',
    }),
  });
  assert.equal(adminBCreate.statusCode, 201);
  const adminBItemId = adminBCreate.json().data.id as string;

  // Admin B cannot list, update, delete, or sample Admin A's items
  const adminBList = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminBCookie },
  });
  assert.equal(adminBList.statusCode, 200);
  assert.equal(adminBList.json().data.items.length, 1);
  assert.equal(adminBList.json().data.items[0].id, adminBItemId);

  assert.equal(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/v1/admin/question-bank/${firstItemId}`,
        headers: { cookie: adminBCookie },
        payload: buildMcqBankPayload({ chapter_id: adminBChapterGrade10Id }),
      })
    ).statusCode,
    404,
  );
  assert.equal(
    (
      await app.inject({
        method: 'DELETE',
        url: `/api/v1/admin/question-bank/${firstItemId}`,
        headers: { cookie: adminBCookie },
      })
    ).statusCode,
    404,
  );

  // Accent-friendly search & topic filter for Admin A
  const searchRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/question-bank?grade=10&search=nguyen%20tu%20khoi',
    headers: { cookie: adminACookie },
  });
  assert.equal(searchRes.statusCode, 200);
  assert.equal(searchRes.json().data.items.length, 1);
  assert.equal(searchRes.json().data.items[0].type, 'short_calc');
  assert.ok(searchRes.json().data.topics.includes('Cấu tạo nguyên tử'));
  assert.ok(searchRes.json().data.topics.includes('Liên kết hóa học'));

  // Sample without replacement across 3 levels (apply combines hard + expert)
  const sampleRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/sample',
    headers: { cookie: adminACookie },
    payload: {
      grade_id: 10,
      know_count: 2,
      understand_count: 1,
      apply_count: 2,
    },
  });
  assert.equal(sampleRes.statusCode, 200);
  const sampledItems = sampleRes.json().data.items as Array<{ id: string; difficulty: string }>;
  assert.equal(sampledItems.length, 5);
  assert.equal(new Set(sampledItems.map((i) => i.id)).size, 5);
  assert.equal(sampledItems.filter((i) => i.difficulty === 'easy').length, 2);
  assert.equal(sampledItems.filter((i) => i.difficulty === 'medium').length, 1);
  assert.equal(
    sampledItems.filter((i) => i.difficulty === 'hard' || i.difficulty === 'expert').length,
    2,
  );

  // Sample with topic filter + shortage error returns INSUFFICIENT_QUESTIONS with details
  const shortageRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/sample',
    headers: { cookie: adminACookie },
    payload: {
      grade_id: 10,
      topic: 'Cấu tạo nguyên tử',
      know_count: 3,
      understand_count: 1,
      apply_count: 2,
    },
  });
  assert.equal(shortageRes.statusCode, 400);
  const shortageBody = shortageRes.json().error;
  assert.equal(shortageBody.code, 'INSUFFICIENT_QUESTIONS');
  assert.ok(Array.isArray(shortageBody.details));
  const knowShortage = shortageBody.details.find(
    (d: { level: string }) => d.level === 'know',
  );
  const applyShortage = shortageBody.details.find(
    (d: { level: string }) => d.level === 'apply',
  );
  assert.deepEqual(
    { level: knowShortage.level, requested: knowShortage.requested, available: knowShortage.available },
    { level: 'know', requested: 3, available: 2 },
  );
  assert.deepEqual(
    { level: applyShortage.level, requested: applyShortage.requested, available: applyShortage.available },
    { level: 'apply', requested: 2, available: 1 },
  );

  // Sample respecting exclude_ids
  const excludedSampleRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/sample',
    headers: { cookie: adminACookie },
    payload: {
      grade_id: 10,
      know_count: 1,
      understand_count: 0,
      apply_count: 0,
      exclude_ids: [firstItemId],
    },
  });
  assert.equal(excludedSampleRes.statusCode, 200);
  assert.equal(excludedSampleRes.json().data.items.length, 1);
  assert.notEqual(excludedSampleRes.json().data.items[0].id, firstItemId);

  // Admin B cannot sample Admin A's questions
  const adminBSample = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank/sample',
    headers: { cookie: adminBCookie },
    payload: {
      grade_id: 10,
      know_count: 2,
      understand_count: 0,
      apply_count: 0,
    },
  });
  assert.equal(adminBSample.statusCode, 400);
  assert.equal(adminBSample.json().error.code, 'INSUFFICIENT_QUESTIONS');
});

test('exam round-trip with topic & bank_item_id, detach on edit, snapshot independence, submitted-only stats, and no pre-submit leak', async () => {
  const { db } = await import('../src/db/index.js');
  const { questions } = await import('../src/db/schema.js');

  // Create a fresh bank item for Admin A
  const createBankRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({
      topic: 'Bảng tuần hoàn',
      difficulty: 'easy',
      default_points: 5,
      content_json: {
        prompt_md: 'Nguyên tố $\\ce{Na}$ thuộc nhóm nào?',
        options: [
          { id: 'A', text_md: 'IA' },
          { id: 'B', text_md: 'IIA' },
        ],
      },
      answer_key_json: { correct_option: 'A' },
      explanation_md: 'Natri có 1e lớp ngoài cùng nên thuộc nhóm IA.',
    }),
  });
  assert.equal(createBankRes.statusCode, 201);
  const bankItem = createBankRes.json().data;

  // Create another bank item for Admin B to verify cross-tenant bank_item_id spoofing is detached
  const createBankBRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/question-bank',
    headers: { cookie: adminBCookie },
    payload: buildMcqBankPayload({
      chapter_id: adminBChapterGrade10Id,
      topic: 'Đề của B',
    }),
  });
  assert.equal(createBankBRes.statusCode, 201);
  const bankItemB = createBankBRes.json().data;

  // 1) Legacy exam payload without topic or bank_item_id still works 100%
  const legacyExamRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề tương thích cũ không có topic/bank_item_id',
      grade_id: 10,
      category: 'practice',
      duration_minutes: 15,
      is_published: false,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 2,
          content_json: {
            prompt_md: 'Ký hiệu của Sắt là gì?',
            options: [
              { id: 'A', text_md: 'Fe' },
              { id: 'B', text_md: 'Cu' },
            ],
          },
          answer_key_json: { correct_option: 'A' },
        },
      ],
    },
  });
  assert.equal(legacyExamRes.statusCode, 201);
  assert.equal(legacyExamRes.json().data.questions[0].topic, null);
  assert.equal(legacyExamRes.json().data.questions[0].bank_item_id, null);

  // 2) Exam with:
  //    Q1: unmodified bankItem -> keeps bank_item_id
  //    Q2: edited prompt from bankItem -> detached (bank_item_id = null)
  //    Q3: spoofed Admin B bank_item_id -> detached (bank_item_id = null)
  const createExamRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/exams',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đề kiểm tra dùng ngân hàng câu hỏi',
      grade_id: 10,
      chapter_id: adminAChapterGrade10Id,
      category: 'practice',
      duration_minutes: 20,
      is_published: true,
      questions: [
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 5,
          topic: 'Bảng tuần hoàn',
          bank_item_id: bankItem.id,
          content_json: bankItem.content_json,
          answer_key_json: bankItem.answer_key_json,
          explanation_md: bankItem.explanation_md,
        },
        {
          type: 'mcq',
          difficulty: 'easy',
          points: 3,
          topic: 'Bảng tuần hoàn (đã sửa)',
          bank_item_id: bankItem.id,
          content_json: {
            ...bankItem.content_json,
            prompt_md: 'Nguyên tố $\\ce{Na}$ (đã sửa nội dung) thuộc nhóm nào?',
          },
          answer_key_json: bankItem.answer_key_json,
          explanation_md: bankItem.explanation_md,
        },
        {
          type: 'mcq',
          difficulty: bankItemB.difficulty,
          points: 2,
          topic: 'Spoof B',
          bank_item_id: bankItemB.id,
          content_json: bankItemB.content_json,
          answer_key_json: bankItemB.answer_key_json,
          explanation_md: bankItemB.explanation_md,
        },
      ],
    },
  });
  assert.equal(createExamRes.statusCode, 201);
  const exam = createExamRes.json().data;
  assert.equal(exam.questions[0].bank_item_id, bankItem.id);
  assert.equal(exam.questions[0].topic, 'Bảng tuần hoàn');
  assert.equal(exam.questions[1].bank_item_id, null);
  assert.equal(exam.questions[1].topic, 'Bảng tuần hoàn (đã sửa)');
  assert.equal(exam.questions[2].bank_item_id, null);

  // Duplicate preserves bank_item_id and multi-tags on source question
  db.update(questions)
    .set({ tags: ['Bảng tuần hoàn', 'Tag phụ cũ'] })
    .where(eq(questions.id, exam.questions[0].id))
    .run();

  const dupRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/exams/${exam.id}/duplicate`,
    headers: { cookie: adminACookie },
  });
  assert.equal(dupRes.statusCode, 201);
  const dupExam = dupRes.json().data;
  assert.equal(dupExam.questions[0].bank_item_id, bankItem.id);
  const clonedQRow = db
    .select({ tags: questions.tags })
    .from(questions)
    .where(eq(questions.id, dupExam.questions[0].id))
    .get();
  assert.deepEqual(clonedQRow?.tags, ['Bảng tuần hoàn', 'Tag phụ cũ']);

  // 3) Student starts attempt -> verify NO pre-submit leak AND stats ignore in_progress attempts
  const startRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam.id}/attempts`,
    headers: { cookie: studentCookie },
  });
  assert.equal(startRes.statusCode, 201);
  const attempt = startRes.json().data;
  for (const q of attempt.questions) {
    assert.equal('answer_key_json' in q, false);
    assert.equal('explanation_md' in q, false);
  }

  const statsWhileInProgress = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/question-bank?topic=B%E1%BA%A3ng%20tu%E1%BA%A7n%20ho%C3%A0n',
    headers: { cookie: adminACookie },
  });
  assert.equal(statsWhileInProgress.statusCode, 200);
  const itemBeforeSubmit = statsWhileInProgress
    .json()
    .data.items.find((i: { id: string }) => i.id === bankItem.id);
  assert.ok(itemBeforeSubmit);
  // Used in exam + duplicated exam = 2 exams; 0 submitted answers
  assert.equal(itemBeforeSubmit.stats.exam_usage_count, 2);
  assert.equal(itemBeforeSubmit.stats.submitted_answer_count, 0);
  assert.equal(itemBeforeSubmit.stats.correct_count, 0);
  assert.equal(itemBeforeSubmit.stats.accuracy_rate, null);

  // Student submits attempt #1 answering Q1 correctly ('A')
  const submit1 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${attempt.attempt_id}/submit`,
    headers: { cookie: studentCookie },
    payload: {
      answers: [{ question_id: exam.questions[0].id, value: 'A' }],
    },
  });
  assert.equal(submit1.statusCode, 200);
  assert.equal(submit1.json().data.score, 5);

  // Student starts & submits attempt #2 answering Q1 wrongly ('B')
  const start2 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/exams/${exam.id}/attempts`,
    headers: { cookie: studentCookie },
  });
  assert.equal(start2.statusCode, 201);
  const submit2 = await app.inject({
    method: 'POST',
    url: `/api/v1/student/attempts/${start2.json().data.attempt_id}/submit`,
    headers: { cookie: studentCookie },
    payload: {
      answers: [{ question_id: exam.questions[0].id, value: 'B' }],
    },
  });
  assert.equal(submit2.statusCode, 200);

  // Stats now reflect 2 submitted answers, 1 correct, 50% accuracy
  const statsAfterSubmit = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/question-bank?topic=B%E1%BA%A3ng%20tu%E1%BA%A7n%20ho%C3%A0n',
    headers: { cookie: adminACookie },
  });
  assert.equal(statsAfterSubmit.statusCode, 200);
  const itemAfterSubmit = statsAfterSubmit
    .json()
    .data.items.find((i: { id: string }) => i.id === bankItem.id);
  assert.equal(itemAfterSubmit.stats.submitted_answer_count, 2);
  assert.equal(itemAfterSubmit.stats.correct_count, 1);
  assert.equal(itemAfterSubmit.stats.accuracy_rate, 50);

  // 4) Update bank item -> published exam snapshot MUST remain completely unchanged!
  const updateBankRes = await app.inject({
    method: 'PUT',
    url: `/api/v1/admin/question-bank/${bankItem.id}`,
    headers: { cookie: adminACookie },
    payload: buildMcqBankPayload({
      topic: 'Bảng tuần hoàn (mới)',
      difficulty: 'hard',
      default_points: 10,
      content_json: {
        prompt_md: 'Nội dung mới hoàn toàn trong ngân hàng',
        options: [
          { id: 'A', text_md: 'Sai' },
          { id: 'B', text_md: 'Đúng' },
        ],
      },
      answer_key_json: { correct_option: 'B' },
      explanation_md: 'Giải thích mới.',
    }),
  });
  assert.equal(updateBankRes.statusCode, 200);

  const examAfterBankUpdate = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/exams/${exam.id}`,
    headers: { cookie: adminACookie },
  });
  assert.equal(examAfterBankUpdate.statusCode, 200);
  const snapQ1 = examAfterBankUpdate.json().data.questions[0];
  assert.equal(snapQ1.content_json.prompt_md, 'Nguyên tố $\\ce{Na}$ thuộc nhóm nào?');
  assert.equal(snapQ1.answer_key_json.correct_option, 'A');
  assert.equal(snapQ1.difficulty, 'easy');

  // 5) Delete bank item -> published exam snapshot stays intact with bank_item_id = null
  const deleteBankRes = await app.inject({
    method: 'DELETE',
    url: `/api/v1/admin/question-bank/${bankItem.id}`,
    headers: { cookie: adminACookie },
  });
  assert.equal(deleteBankRes.statusCode, 200);

  const examAfterBankDelete = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/exams/${exam.id}`,
    headers: { cookie: adminACookie },
  });
  assert.equal(examAfterBankDelete.statusCode, 200);
  const snapQ1AfterDelete = examAfterBankDelete.json().data.questions[0];
  assert.equal(snapQ1AfterDelete.bank_item_id, null);
  assert.equal(snapQ1AfterDelete.content_json.prompt_md, 'Nguyên tố $\\ce{Na}$ thuộc nhóm nào?');
  assert.equal(snapQ1AfterDelete.answer_key_json.correct_option, 'A');
});
