import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

// Force isolated in-memory SQLite before loading any application modules
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '5';
process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';
process.env.SESSION_COOKIE_NAME = 'chemora_admin_session';
process.env.STUDENT_SESSION_COOKIE_NAME = 'chemora_student_session';

interface CookieEntry {
  name: string;
  value: string;
  httpOnly?: boolean;
  sameSite?: string;
  maxAge?: number;
  expires?: Date;
}

function getCookie(cookies: CookieEntry[], name: string): CookieEntry | undefined {
  return cookies.find((c) => c.name === name);
}

let app: FastifyInstance;
let closeDbFn: () => Promise<void>;

const ADMIN_USERNAME = 'admin';
const ADMIN_EMAIL = 'staff-admin@test.chemora.local';
const ADMIN_PASS = 'StaffAdminPass#2026';
const TEACHER_USERNAME = 'gv_chemora';
const TEACHER_EMAIL = 'staff-teacher@test.chemora.local';
const TEACHER_PASS = 'StaffTeacherPass#2026';
const DISABLED_EMAIL = 'staff-disabled@test.chemora.local';
const DISABLED_PASS = 'StaffDisabledPass#2026';
const STUDENT_USERNAME = 'learner_one';
const STUDENT_EMAIL = 'learner-one@test.chemora.local';
const STUDENT_PASS = 'LearnerOnePass#2026';
const LEGACY_STUDENT_EMAIL = 'legacy-null-user@test.chemora.local';
const LEGACY_STUDENT_PASS = 'LegacyStudentPass#2026';
const OVERLAP_EMAIL = 'dual-account@test.chemora.local';
const OVERLAP_TEACHER_PASS = 'DualTeacherPass#2026';
const OVERLAP_STUDENT_PASS = 'DualStudentPass#2026';

before(async () => {
  const [{ buildApp }, { db, closeDb }, { teachers, students, grades }, { hashPassword }] =
    await Promise.all([
      import('../src/app.js'),
      import('../src/db/index.js'),
      import('../src/db/schema.js'),
      import('../src/utils/crypto.js'),
    ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  await db
    .insert(grades)
    .values([
      { id: 10, name: 'Hóa học 10', slug: 'hoa-10', colorToken: 'grade-10' },
      { id: 11, name: 'Hóa học 11', slug: 'hoa-11', colorToken: 'grade-11' },
      { id: 12, name: 'Hóa học 12', slug: 'hoa-12', colorToken: 'grade-12' },
    ])
    .onConflictDoNothing();

  await db.insert(teachers).values([
    {
      email: ADMIN_EMAIL,
      username: ADMIN_USERNAME,
      passwordHash: await hashPassword(ADMIN_PASS),
      fullName: 'Quản trị viên thử nghiệm',
      role: 'owner',
      isActive: true,
    },
    {
      email: TEACHER_EMAIL,
      username: TEACHER_USERNAME,
      passwordHash: await hashPassword(TEACHER_PASS),
      fullName: 'Giáo viên thử nghiệm',
      role: 'admin',
      isActive: true,
    },
    {
      email: DISABLED_EMAIL,
      username: 'disabled_admin',
      passwordHash: await hashPassword(DISABLED_PASS),
      fullName: 'Admin bị khóa',
      role: 'admin',
      isActive: false,
      pendingReview: true,
    },
    {
      email: OVERLAP_EMAIL,
      username: null,
      passwordHash: await hashPassword(OVERLAP_TEACHER_PASS),
      fullName: 'Tài khoản trùng (Giáo viên)',
      role: 'admin',
      isActive: true,
    },
  ]);

  await db.insert(students).values([
    {
      email: OVERLAP_EMAIL,
      username: null,
      passwordHash: await hashPassword(OVERLAP_STUDENT_PASS),
      fullName: 'Tài khoản trùng (Học sinh)',
      gradeId: 11,
      isActive: true,
    },
    {
      email: LEGACY_STUDENT_EMAIL,
      username: null,
      passwordHash: await hashPassword(LEGACY_STUDENT_PASS),
      fullName: 'Học sinh cũ chưa có username',
      gradeId: 12,
      isActive: true,
    },
  ]);

  app = await buildApp();
  await app.ready();
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('POST /api/v1/auth/register creates student with normalized username and blocks existing teacher email', async () => {
  const regRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.0.0.1',
    payload: {
      username: '  Learner_One  ',
      email: STUDENT_EMAIL,
      password: STUDENT_PASS,
      full_name: 'Học sinh thử nghiệm',
      grade_id: 10,
    },
  });

  assert.equal(regRes.statusCode, 201);
  const regBody = regRes.json();
  assert.equal(regBody.data.student.email, STUDENT_EMAIL);
  assert.equal(regBody.data.student.username, STUDENT_USERNAME);
  assert.ok(regBody.data.expires_at);
  const studentCookie = getCookie(regRes.cookies as CookieEntry[], 'chemora_student_session');
  assert.ok(studentCookie && studentCookie.value.length >= 32);
  assert.equal(studentCookie.httpOnly, true);

  // Attempting to register with an existing teacher email must return generic 409
  const conflictRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.0.0.2',
    payload: {
      username: 'valid_other_user',
      email: ADMIN_EMAIL,
      password: STUDENT_PASS,
      full_name: 'Trùng email giáo viên',
      grade_id: 10,
    },
  });

  assert.equal(conflictRes.statusCode, 409);
  assert.equal(conflictRes.json().error.code, 'CONFLICT');
});

test('POST /api/v1/auth/register validates username and enforces case-insensitive uniqueness across teachers & students', async () => {
  // Missing username
  const missingRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.0.1.1',
    payload: {
      email: 'no-user@test.chemora.local',
      password: STUDENT_PASS,
      full_name: 'Thiếu Username',
      grade_id: 10,
    },
  });
  assert.equal(missingRes.statusCode, 400);
  assert.equal(missingRes.json().error.code, 'VALIDATION_ERROR');

  // Invalid username formats (too short, contains @, starts with punctuation)
  for (const badUsername of ['ab', 'bad@name', '_leading', 'has space']) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      remoteAddress: '10.0.1.2',
      payload: {
        username: badUsername,
        email: 'bad-user@test.chemora.local',
        password: STUDENT_PASS,
        full_name: 'Username Sai',
        grade_id: 10,
      },
    });
    assert.equal(res.statusCode, 400, `Expected 400 for username "${badUsername}"`);
  }

  // Reserved admin username rejected for students
  const reservedRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.0.1.3',
    payload: {
      username: 'ADMIN',
      email: 'wannabe-admin@test.chemora.local',
      password: STUDENT_PASS,
      full_name: 'Thử đăng ký admin',
      grade_id: 10,
    },
  });
  assert.equal(reservedRes.statusCode, 400);
  assert.equal(reservedRes.json().error.code, 'VALIDATION_ERROR');

  // Duplicate teacher username (case-insensitive) -> 409
  const teacherDupRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.0.1.4',
    payload: {
      username: 'GV_Chemora',
      email: 'dup-teacher-user@test.chemora.local',
      password: STUDENT_PASS,
      full_name: 'Trùng username giáo viên',
      grade_id: 10,
    },
  });
  assert.equal(teacherDupRes.statusCode, 409);
  assert.equal(teacherDupRes.json().error.code, 'CONFLICT');

  // Duplicate student username (case-insensitive) -> 409
  const studentDupRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    remoteAddress: '10.0.1.5',
    payload: {
      username: 'LEARNER_ONE',
      email: 'dup-student-user@test.chemora.local',
      password: STUDENT_PASS,
      full_name: 'Trùng username học sinh',
      grade_id: 10,
    },
  });
  assert.equal(studentDupRes.statusCode, 409);
  assert.equal(studentDupRes.json().error.code, 'CONFLICT');
});

test('POST /api/v1/auth/login authenticates admin/teacher by email or username, sets admin cookie, clears student cookie, and enforces /me isolation', async () => {
  const loginRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.0.3',
    headers: {
      cookie: 'chemora_student_session=stale_student_token_000000000000000000000000',
    },
    payload: {
      identifier: 'ADMIN',
      password: ADMIN_PASS,
    },
  });

  assert.equal(loginRes.statusCode, 200);
  const body = loginRes.json();
  assert.equal(body.data.account_type, 'admin');
  assert.equal(body.data.teacher.email, ADMIN_EMAIL);
  assert.equal(body.data.teacher.username, ADMIN_USERNAME);
  assert.equal(body.data.teacher.role, 'owner');
  assert.equal('passwordHash' in body.data.teacher, false);
  assert.equal('student' in body.data, false);
  assert.ok(body.data.expires_at);

  const adminCookie = getCookie(loginRes.cookies as CookieEntry[], 'chemora_admin_session');
  assert.ok(adminCookie && adminCookie.value.length >= 32);
  assert.equal(adminCookie.httpOnly, true);

  const clearedStudentCookie = getCookie(
    loginRes.cookies as CookieEntry[],
    'chemora_student_session',
  );
  assert.ok(clearedStudentCookie);
  assert.equal(clearedStudentCookie.value, '');

  const cookieHeader = `chemora_admin_session=${adminCookie.value}`;

  const adminMe = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/auth/me',
    headers: { cookie: cookieHeader },
  });
  assert.equal(adminMe.statusCode, 200);
  assert.equal(adminMe.json().data.teacher.email, ADMIN_EMAIL);
  assert.equal(adminMe.json().data.teacher.username, ADMIN_USERNAME);

  const studentMe = await app.inject({
    method: 'GET',
    url: '/api/v1/auth/me',
    headers: { cookie: cookieHeader },
  });
  assert.equal(studentMe.statusCode, 401);

  const logoutRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/auth/logout',
    headers: { cookie: cookieHeader },
  });
  assert.equal(logoutRes.statusCode, 200);

  const afterLogout = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/auth/me',
    headers: { cookie: cookieHeader },
  });
  assert.equal(afterLogout.statusCode, 401);
});

test('POST /api/v1/auth/login authenticates student by username or email (including NULL legacy username), ignores forged role, clears admin cookie, and blocks /admin/auth/me', async () => {
  // Login by case-insensitive username with forged role
  const loginRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.0.4',
    headers: {
      cookie: 'chemora_admin_session=stale_admin_token_00000000000000000000000000',
    },
    payload: {
      identifier: 'Learner_One',
      password: STUDENT_PASS,
      role: 'owner',
      account_type: 'admin',
    },
  });

  assert.equal(loginRes.statusCode, 200);
  const body = loginRes.json();
  assert.equal(body.data.account_type, 'student');
  assert.equal(body.data.student.email, STUDENT_EMAIL);
  assert.equal(body.data.student.username, STUDENT_USERNAME);
  assert.equal('teacher' in body.data, false);
  assert.ok(body.data.expires_at);

  const studentCookie = getCookie(loginRes.cookies as CookieEntry[], 'chemora_student_session');
  assert.ok(studentCookie && studentCookie.value.length >= 32);
  assert.equal(studentCookie.httpOnly, true);

  const clearedAdminCookie = getCookie(loginRes.cookies as CookieEntry[], 'chemora_admin_session');
  assert.ok(clearedAdminCookie);
  assert.equal(clearedAdminCookie.value, '');

  const cookieHeader = `chemora_student_session=${studentCookie.value}`;

  const studentMe = await app.inject({
    method: 'GET',
    url: '/api/v1/auth/me',
    headers: { cookie: cookieHeader },
  });
  assert.equal(studentMe.statusCode, 200);
  assert.equal(studentMe.json().data.student.email, STUDENT_EMAIL);
  assert.equal(studentMe.json().data.student.username, STUDENT_USERNAME);

  const adminMe = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/auth/me',
    headers: { cookie: cookieHeader },
  });
  assert.equal(adminMe.statusCode, 401);

  const logoutRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/logout',
    headers: { cookie: cookieHeader },
  });
  assert.equal(logoutRes.statusCode, 200);

  // Legacy student with username = NULL still logs in via email
  const legacyRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.1.6',
    payload: {
      email: LEGACY_STUDENT_EMAIL,
      password: LEGACY_STUDENT_PASS,
    },
  });
  assert.equal(legacyRes.statusCode, 200);
  assert.equal(legacyRes.json().data.account_type, 'student');
  assert.equal(legacyRes.json().data.student.username, null);
});

test('POST /api/v1/auth/login resolves overlapping email by matching credentials and rejects invalid/disabled accounts uniformly without clearing cookies', async () => {
  const teacherMatch = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.0.5',
    payload: { email: OVERLAP_EMAIL, password: OVERLAP_TEACHER_PASS },
  });
  assert.equal(teacherMatch.statusCode, 200);
  assert.equal(teacherMatch.json().data.account_type, 'admin');

  const studentMatch = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.0.6',
    payload: { email: OVERLAP_EMAIL, password: OVERLAP_STUDENT_PASS },
  });
  assert.equal(studentMatch.statusCode, 200);
  assert.equal(studentMatch.json().data.account_type, 'student');

  const disabledRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.0.7',
    headers: {
      cookie: 'chemora_admin_session=existing_session_00000000000000000000000000',
    },
    payload: { identifier: 'disabled_admin', password: DISABLED_PASS },
  });
  assert.equal(disabledRes.statusCode, 401);
  assert.equal(disabledRes.json().error.code, 'UNAUTHORIZED');
  assert.equal(
    disabledRes.json().error.message,
    'Tên đăng nhập, email hoặc mật khẩu không đúng.',
  );
  assert.equal(disabledRes.cookies.length, 0);

  const wrongPassRes = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: '10.0.0.8',
    payload: { identifier: ADMIN_USERNAME, password: 'WrongPassword#999' },
  });
  assert.equal(wrongPassRes.statusCode, 401);
  assert.equal(
    wrongPassRes.json().error.message,
    'Tên đăng nhập, email hoặc mật khẩu không đúng.',
  );
});

test('Legacy POST /api/v1/admin/auth/login remains admin-only (supports email or username) and shares IP rate-limit budget with /api/v1/auth/login', async () => {
  const teacherLegacy = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/auth/login',
    remoteAddress: '10.0.0.9',
    payload: { identifier: TEACHER_USERNAME, password: TEACHER_PASS },
  });
  assert.equal(teacherLegacy.statusCode, 200);
  assert.equal(teacherLegacy.json().data.teacher.email, TEACHER_EMAIL);
  assert.equal(teacherLegacy.json().data.teacher.username, TEACHER_USERNAME);

  const studentLegacy = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/auth/login',
    remoteAddress: '10.0.0.10',
    payload: { identifier: STUDENT_USERNAME, password: STUDENT_PASS },
  });
  assert.equal(studentLegacy.statusCode, 401);

  // Alternate 5 failed login attempts across both endpoints from the same IP
  const budgetIp = '10.0.0.99';
  const urls = [
    '/api/v1/auth/login',
    '/api/v1/admin/auth/login',
    '/api/v1/auth/login',
    '/api/v1/admin/auth/login',
    '/api/v1/auth/login',
  ];
  for (const url of urls) {
    const res = await app.inject({
      method: 'POST',
      url,
      remoteAddress: budgetIp,
      payload: { identifier: ADMIN_EMAIL, password: 'BadPassword#1234' },
    });
    assert.equal(res.statusCode, 401, `Expected 401 on ${url}`);
  }

  // 6th attempt on either endpoint must hit 429 RATE_LIMITED
  const sixth = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/auth/login',
    remoteAddress: budgetIp,
    payload: { identifier: ADMIN_USERNAME, password: ADMIN_PASS },
  });
  assert.equal(sixth.statusCode, 429);
  assert.equal(sixth.json().error.code, 'RATE_LIMITED');
});

const staffUrl = '/api/v1/owner/users';
const legacyStaffUrl = '/api/v1/admin/users';
const staffInput = {
  username: ' New_Admin ', full_name: 'Quản trị mới', email: 'New_Admin@example.com',
  password: 'Temporary-Test-Only-2026',
};

async function staffLogin(identifier: string, password: string, ip: string) {
  const response = await app.inject({
    method: 'POST', url: '/api/v1/auth/login', remoteAddress: ip, payload: { identifier, password },
  });
  assert.equal(response.statusCode, 200);
  const session = getCookie(response.cookies as CookieEntry[], 'chemora_admin_session');
  assert.ok(session?.value);
  return { headers: { cookie: `${session.name}=${session.value}` }, teacher: response.json().data.teacher };
}

test('only owner may manage admin accounts; rejects owner/legacy roles, weak passwords and collisions', async () => {
  const owner = await staffLogin(ADMIN_USERNAME, ADMIN_PASS, '10.1.1.1');
  const instructor = await staffLogin(TEACHER_USERNAME, TEACHER_PASS, '10.1.1.2');
  for (const url of [staffUrl, legacyStaffUrl]) {
    for (const method of ['GET', 'POST'] as const) {
      const req = { method, url, ...(method === 'POST' ? { payload: staffInput } : {}) };
      assert.equal((await app.inject(req)).statusCode, 401);
      assert.equal((await app.inject({ ...req, headers: instructor.headers })).statusCode, 403);
    }
  }
  const create = (patch: object) => app.inject({
    method: 'POST', url: staffUrl, headers: owner.headers, payload: { ...staffInput, ...patch },
  });
  for (const patch of [
    { role: 'owner' },
    { role: 'super_admin' },
    { role: 'teacher' },
    { role: 'editor' },
    { password: 'short' },
    { username: 'bad id' },
    { isActive: true },
  ]) {
    assert.equal((await create(patch)).statusCode, 400);
  }
  for (const patch of [
    { username: TEACHER_USERNAME.toUpperCase() },
    { email: LEGACY_STUDENT_EMAIL.toUpperCase() },
    { username: STUDENT_USERNAME },
  ]) {
    assert.equal((await create(patch)).statusCode, 409);
  }
});

test('owner provisions admin; first login requires password change; owner cannot enter teaching CMS and admin cannot manage staff', async () => {
  const owner = await staffLogin(ADMIN_USERNAME, ADMIN_PASS, '10.1.2.1');
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/overview', headers: owner.headers })).statusCode, 403);
  const created = await app.inject({ method: 'POST', url: staffUrl, headers: owner.headers, payload: staffInput });
  assert.equal(created.statusCode, 201);
  assert.equal(created.cookies.length, 0);
  const user = created.json().data;
  assert.equal(user.username, 'new_admin');
  assert.equal(user.email, 'new_admin@example.com');
  assert.equal(user.role, 'admin');
  assert.equal(user.is_active, true);
  assert.equal(user.pending_review, false);
  const list = await app.inject({ method: 'GET', url: staffUrl, headers: owner.headers });
  assert.equal(list.statusCode, 200);
  assert.ok(list.json().data.users.some((row: { id: string }) => row.id === user.id));
  assert.ok(list.json().data.users.every((row: { role: string }) => row.role === 'admin'));
  assert.doesNotMatch(list.body + created.body, /password|argon2|Temporary-Test/i);
  assert.equal((await app.inject({ method: 'POST', url: staffUrl, headers: owner.headers, payload: staffInput })).statusCode, 409);

  const first = await staffLogin(user.username, staffInput.password, '10.1.2.2');
  assert.equal(first.teacher.must_change_password, true);
  const otherTemporary = await staffLogin(user.email, staffInput.password, '10.1.2.4');
  for (const url of [staffUrl, '/api/v1/admin/overview']) {
    assert.equal((await app.inject({ method: 'GET', url, headers: first.headers })).statusCode, 403);
  }
  const newPassword = 'Only-For-This-Test-2026';
  const change = (current_password: string, new_password: string) => app.inject({
    method: 'POST', url: '/api/v1/admin/auth/change-password', headers: first.headers,
    payload: { current_password, new_password },
  });
  assert.equal((await change('bad', newPassword)).statusCode, 400);
  assert.equal((await change(staffInput.password, staffInput.password)).statusCode, 400);
  assert.equal((await change(staffInput.password, newPassword)).statusCode, 200);
  for (const session of [first, otherTemporary]) {
    assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/overview', headers: session.headers })).statusCode, 401);
  }
  assert.equal((await app.inject({
    method: 'POST', url: '/api/v1/auth/login', remoteAddress: '10.1.2.2',
    payload: { identifier: user.username, password: staffInput.password },
  })).statusCode, 401);

  const { headers, teacher } = await staffLogin(user.email, newPassword, '10.1.2.3');
  assert.equal(teacher.must_change_password, false);
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/overview', headers })).statusCode, 200);
  assert.equal((await app.inject({ method: 'GET', url: staffUrl, headers })).statusCode, 403);
  assert.equal((await app.inject({ method: 'POST', url: staffUrl, headers, payload: staffInput })).statusCode, 403);

  const toggle = (id: string, by: typeof headers, is_active: boolean) => app.inject({
    method: 'PATCH', url: `${staffUrl}/${id}/status`, headers: by, payload: { is_active },
  });
  assert.equal((await toggle(owner.teacher.id, owner.headers, false)).statusCode, 404);
  assert.equal((await toggle(user.id, headers, false)).statusCode, 403);

  const otherAdmin = await staffLogin(user.username, newPassword, '10.1.2.5');
  assert.equal((await toggle(user.id, owner.headers, false)).statusCode, 200);
  const blocked = await app.inject({
    method: 'POST', url: '/api/v1/auth/login', remoteAddress: '10.1.2.6',
    payload: { identifier: user.email, password: newPassword },
  });
  assert.equal(blocked.statusCode, 401);
  assert.equal((await toggle(user.id, owner.headers, true)).statusCode, 200);
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/overview', headers: otherAdmin.headers })).statusCode, 401);
  assert.equal((await app.inject({ method: 'GET', url: '/api/v1/admin/overview', headers })).statusCode, 401);
});

test('a login started with a replaced password cannot issue a new staff session', async () => {
  const { createTeacherSession, findTeacherByIdentifier } = await import('../src/modules/admin-auth/adminAuth.repository.js');
  const account = await findTeacherByIdentifier(TEACHER_USERNAME);
  assert.ok(account);
  const issued = await createTeacherSession({
    teacherId: account.id, id: 'obsolete-login-test', ipAddress: null, userAgent: null,
    expiresAt: new Date(Date.now() + 60_000),
  }, 'outdated-password-hash');
  assert.equal(issued, false);
});
