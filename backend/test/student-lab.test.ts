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
  const [{ buildApp }, { db, closeDb }, { students, teachers }, { hashPassword }] =
    await Promise.all([
      import('../src/app.js'),
      import('../src/db/index.js'),
      import('../src/db/schema.js'),
      import('../src/utils/crypto.js'),
    ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  await db.insert(teachers).values({
    email: 'teacher@lab.test',
    username: 'teacher_lab',
    passwordHash: await hashPassword('TeacherPass#2026'),
    fullName: 'Cô Minh Anh',
    role: 'admin',
    isActive: true,
  });

  await db.insert(students).values([
    {
      email: 'student1@lab.test',
      username: 'stu_lab_1',
      passwordHash: await hashPassword('StudentOne#2026'),
      fullName: 'Nguyễn Minh Khoa',
      gradeId: 10,
      isActive: true,
    },
    {
      email: 'student2@lab.test',
      username: 'stu_lab_2',
      passwordHash: await hashPassword('StudentTwo#2026'),
      fullName: 'Trần Gia Hân',
      gradeId: 11,
      isActive: true,
    },
  ]);

  app = await buildApp();
  await app.ready();

  adminCookie = await loginCookie('teacher_lab', 'TeacherPass#2026', 'chemora_admin_session', '10.12.0.1');
  student1Cookie = await loginCookie('stu_lab_1', 'StudentOne#2026', 'chemora_student_session', '10.12.0.2');
  student2Cookie = await loginCookie('stu_lab_2', 'StudentTwo#2026', 'chemora_student_session', '10.12.0.3');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('lab results endpoints require student session and reject unauthenticated or admin cookies with 401', async () => {
  const endpoints = [
    { method: 'GET' as const, url: '/api/v1/student/lab-results' },
    {
      method: 'POST' as const,
      url: '/api/v1/student/lab-results',
      payload: {
        simulation_id: 'ph_scale',
        parameters_json: { ph: 3.5 },
      },
    },
    { method: 'DELETE' as const, url: '/api/v1/student/lab-results/non-existent-id' },
  ];

  for (const ep of endpoints) {
    const unauthRes = await app.inject({
      method: ep.method,
      url: ep.url,
      payload: ep.payload,
    });
    assert.equal(unauthRes.statusCode, 401);
    assert.equal(unauthRes.json().error.code, 'UNAUTHORIZED');

    const adminRes = await app.inject({
      method: ep.method,
      url: ep.url,
      headers: { cookie: adminCookie },
      payload: ep.payload,
    });
    assert.equal(adminRes.statusCode, 401);
    assert.equal(adminRes.json().error.code, 'UNAUTHORIZED');
  }
});

test('lab results validate simulation_id, parameter bounds/keys, finite numbers, and note limits with 400', async () => {
  const { createLabResultBodySchema } = await import(
    '../src/modules/student-lab/studentLab.schema.js'
  );

  // Non-finite values rejected at schema level (NaN, Infinity, -Infinity)
  for (const badNum of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const parsed = createLabResultBodySchema.safeParse({
      simulation_id: 'ph_scale',
      parameters_json: { ph: badNum },
    });
    assert.equal(parsed.success, false, `Expected non-finite number ${badNum} to fail validation`);
  }

  // Invalid simulation_id on GET query -> 400
  const badQueryRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lab-results?simulation_id=invalid_sim',
    headers: { cookie: student1Cookie },
  });
  assert.equal(badQueryRes.statusCode, 400);
  assert.equal(badQueryRes.json().error.code, 'VALIDATION_ERROR');

  // Invalid simulation_id on POST -> 400
  const badSimPost = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'unknown_lab',
      parameters_json: { temp: 25 },
    },
  });
  assert.equal(badSimPost.statusCode, 400);
  assert.equal(badSimPost.json().error.code, 'VALIDATION_ERROR');

  // Out-of-range numbers (> 1e6 or < -1e6) -> 400
  for (const outOfRange of [1_000_001, -1_000_001]) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/student/lab-results',
      headers: { cookie: student1Cookie },
      payload: {
        simulation_id: 'reaction_rate',
        parameters_json: { concentration: outOfRange },
      },
    });
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().error.code, 'VALIDATION_ERROR');
  }

  // More than 15 parameter keys -> 400
  const tooManyParams: Record<string, number> = {};
  for (let i = 1; i <= 16; i += 1) {
    tooManyParams[`k${i}`] = i;
  }
  const tooManyKeysRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'neutralization',
      parameters_json: tooManyParams,
    },
  });
  assert.equal(tooManyKeysRes.statusCode, 400);
  assert.equal(tooManyKeysRes.json().error.code, 'VALIDATION_ERROR');

  // Oversized parameter key (> 40 chars) or string value (> 120 chars) -> 400
  const longKeyRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'ph_scale',
      parameters_json: { ['k'.repeat(41)]: 7 },
    },
  });
  assert.equal(longKeyRes.statusCode, 400);
  assert.equal(longKeyRes.json().error.code, 'VALIDATION_ERROR');

  const longValRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'indicator_colors',
      parameters_json: { color: 'x'.repeat(121) },
    },
  });
  assert.equal(longValRes.statusCode, 400);
  assert.equal(longValRes.json().error.code, 'VALIDATION_ERROR');

  // Oversized observation_note (> 1000 chars) and prediction_text (> 500 chars) -> 400
  const oversizedNoteRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'atomic_structure',
      observation_note: 'a'.repeat(1001),
      parameters_json: { z: 6 },
    },
  });
  assert.equal(oversizedNoteRes.statusCode, 400);
  assert.equal(oversizedNoteRes.json().error.code, 'VALIDATION_ERROR');

  const oversizedPredictionRes = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'chemical_bonding',
      prediction_text: 'p'.repeat(501),
      parameters_json: { bond: 'covalent' },
    },
  });
  assert.equal(oversizedPredictionRes.statusCode, 400);
  assert.equal(oversizedPredictionRes.json().error.code, 'VALIDATION_ERROR');
});

test('students can create, list, filter by simulation_id, aggregate completed_simulation_ids, and delete own results', async () => {
  const { db } = await import('../src/db/index.js');
  const { studentLabResults } = await import('../src/db/schema.js');

  // Create record 1 (ph_scale) with check_passed omitted -> defaults to false
  const post1 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'ph_scale',
      prediction_text: '  Dung dịch HCl có pH thấp  ',
      observation_note: '  pH = 1,0 đỏ đậm  ',
      parameters_json: { substance: 'HCl 0.1M', ph: 1, acidic: true },
    },
  });
  assert.equal(post1.statusCode, 201);
  const item1 = post1.json().data;
  assert.ok(typeof item1.id === 'string' && item1.id.length > 0);
  assert.equal(item1.simulation_id, 'ph_scale');
  assert.equal(item1.prediction_text, 'Dung dịch HCl có pH thấp');
  assert.equal(item1.observation_note, 'pH = 1,0 đỏ đậm');
  assert.equal(item1.check_passed, false);
  assert.deepEqual(item1.parameters_json, { substance: 'HCl 0.1M', ph: 1, acidic: true });
  assert.ok(typeof item1.created_at === 'string' && item1.created_at.length > 0);

  // Create record 2 (neutralization) with blank prediction -> null, check_passed = true
  const post2 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'neutralization',
      prediction_text: '   ',
      observation_note: 'Điểm tương đương tại pH = 7',
      check_passed: true,
      parameters_json: { acidMl: 25, baseMl: 25, equivalence: true },
    },
  });
  assert.equal(post2.statusCode, 201);
  const item2 = post2.json().data;
  assert.equal(item2.prediction_text, null);
  assert.equal(item2.check_passed, true);

  // Create record 3 (ph_scale again) to verify ordering and distinct completed_simulation_ids
  const post3 = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'ph_scale',
      observation_note: 'NaOH loãng có pH kiềm',
      check_passed: true,
      parameters_json: { substance: 'NaOH 0.01M', ph: 12, acidic: false },
    },
  });
  assert.equal(post3.statusCode, 201);
  const item3 = post3.json().data;

  // Set deterministic timestamps so created_at DESC ordering is guaranteed
  const baseMs = Date.now();
  db.update(studentLabResults)
    .set({ createdAt: new Date(baseMs - 20_000) })
    .where(eq(studentLabResults.id, item1.id))
    .run();
  db.update(studentLabResults)
    .set({ createdAt: new Date(baseMs - 10_000) })
    .where(eq(studentLabResults.id, item2.id))
    .run();
  db.update(studentLabResults)
    .set({ createdAt: new Date(baseMs) })
    .where(eq(studentLabResults.id, item3.id))
    .run();

  // Unfiltered GET returns all 3 items ordered newest first + distinct completed_simulation_ids
  const listAll = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
  });
  assert.equal(listAll.statusCode, 200);
  const allData = listAll.json().data;
  assert.deepEqual(
    allData.items.map((x: { id: string }) => x.id),
    [item3.id, item2.id, item1.id],
  );
  assert.deepEqual(allData.completed_simulation_ids, ['ph_scale', 'neutralization']);

  // Filtered GET by simulation_id returns only matching items, but completed_simulation_ids stays unfiltered
  const listPh = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lab-results?simulation_id=ph_scale',
    headers: { cookie: student1Cookie },
  });
  assert.equal(listPh.statusCode, 200);
  const phData = listPh.json().data;
  assert.deepEqual(
    phData.items.map((x: { id: string }) => x.id),
    [item3.id, item1.id],
  );
  assert.deepEqual(phData.completed_simulation_ids, ['ph_scale', 'neutralization']);

  // Delete own record (item2 - the only neutralization record) -> 200
  const delOwn = await app.inject({
    method: 'DELETE',
    url: `/api/v1/student/lab-results/${item2.id}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(delOwn.statusCode, 200);
  assert.deepEqual(delOwn.json().data, { id: item2.id, deleted: true });

  // Deleting the same record again -> 404
  const delAgain = await app.inject({
    method: 'DELETE',
    url: `/api/v1/student/lab-results/${item2.id}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(delAgain.statusCode, 404);
  assert.equal(delAgain.json().error.code, 'NOT_FOUND');

  // completed_simulation_ids reflects removal of neutralization
  const listAfterDel = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
  });
  assert.equal(listAfterDel.statusCode, 200);
  assert.equal(listAfterDel.json().data.items.length, 2);
  assert.deepEqual(listAfterDel.json().data.completed_simulation_ids, ['ph_scale']);
});

test('lab results enforce strict cross-student isolation on view and delete', async () => {
  // Student 1 creates a record
  const s1Create = await app.inject({
    method: 'POST',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student1Cookie },
    payload: {
      simulation_id: 'reaction_rate',
      observation_note: 'Tăng nhiệt độ làm tăng tốc độ phản ứng',
      check_passed: true,
      parameters_json: { temperatureC: 50, catalyst: true },
    },
  });
  assert.equal(s1Create.statusCode, 201);
  const s1RecordId = s1Create.json().data.id as string;

  // Student 2 sees zero items and zero completed simulations
  const s2List = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lab-results',
    headers: { cookie: student2Cookie },
  });
  assert.equal(s2List.statusCode, 200);
  assert.deepEqual(s2List.json().data.items, []);
  assert.deepEqual(s2List.json().data.completed_simulation_ids, []);

  // Student 2 cannot delete Student 1's record -> 404
  const s2Delete = await app.inject({
    method: 'DELETE',
    url: `/api/v1/student/lab-results/${s1RecordId}`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(s2Delete.statusCode, 404);
  assert.equal(s2Delete.json().error.code, 'NOT_FOUND');

  // Student 1's record is still intact
  const s1Check = await app.inject({
    method: 'GET',
    url: '/api/v1/student/lab-results?simulation_id=reaction_rate',
    headers: { cookie: student1Cookie },
  });
  assert.equal(s1Check.statusCode, 200);
  assert.ok(
    (s1Check.json().data.items as Array<{ id: string }>).some((item) => item.id === s1RecordId),
  );
});
