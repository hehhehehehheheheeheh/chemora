import assert from 'node:assert/strict';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import type { FastifyInstance } from 'fastify';

process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.COOKIE_SECURE = 'false';
process.env.LOGIN_RATE_LIMIT_MAX = '50';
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
let student1Cookie = '';
let student2Cookie = '';
let student3Cookie = '';

let adminAPracticeExamId = '';
let adminAUnpublishedExamId = '';
let adminATimedExamId = '';
let adminANoMcqExamId = '';
let adminBPracticeExamId = '';

async function loginCookie(identifier: string, password: string, cookieName: string, ip: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    remoteAddress: ip,
    payload: { identifier, password },
  });
  assert.equal(res.statusCode, 200, `Login failed for ${identifier}: ${res.body}`);
  const c = (res.cookies as CookieEntry[]).find((x) => x.name === cookieName);
  assert.ok(c?.value);
  return `${c.name}=${c.value}`;
}

before(async () => {
  const [
    { buildApp },
    { db, closeDb },
    { examQuestions, exams, questions, students, teachers },
    { hashPassword },
  ] = await Promise.all([
    import('../src/app.js'),
    import('../src/db/index.js'),
    import('../src/db/schema.js'),
    import('../src/utils/crypto.js'),
  ]);

  closeDbFn = closeDb;
  migrate(db, { migrationsFolder: path.resolve('src/db/migrations') });

  const [owner] = await db
    .insert(teachers)
    .values({
      email: 'owner-gr@test.local',
      username: 'owner_gr',
      passwordHash: await hashPassword('OwnerGrPass#2026'),
      fullName: 'Chủ hệ thống',
      role: 'owner',
      isActive: true,
    })
    .returning({ id: teachers.id });
  assert.ok(owner);

  const [adminA] = await db
    .insert(teachers)
    .values({
      email: 'admin-a-gr@test.local',
      username: 'admin_a_gr',
      passwordHash: await hashPassword('AdminAGrPass#2026'),
      fullName: 'Thầy Hùng Hóa 10',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  assert.ok(adminA);

  const [adminB] = await db
    .insert(teachers)
    .values({
      email: 'admin-b-gr@test.local',
      username: 'admin_b_gr',
      passwordHash: await hashPassword('AdminBGrPass#2026'),
      fullName: 'Cô Mai Hóa 11',
      role: 'admin',
      isActive: true,
    })
    .returning({ id: teachers.id });
  assert.ok(adminB);

  const studentSeeds = [
    {
      email: 'stu1-gr@test.local',
      username: 'stu1_gr',
      pass: 'Student1Gr#2026',
      fullName: 'Nguyễn Minh Anh',
    },
    {
      email: 'stu2-gr@test.local',
      username: 'stu2_gr',
      pass: 'Student2Gr#2026',
      fullName: 'Trần Quốc Bảo',
    },
    {
      email: 'stu3-gr@test.local',
      username: 'stu3_gr',
      pass: 'Student3Gr#2026',
      fullName: 'Lê Thu Hà',
    },
  ];
  for (const s of studentSeeds) {
    await db.insert(students).values({
      email: s.email,
      username: s.username,
      passwordHash: await hashPassword(s.pass),
      fullName: s.fullName,
      gradeId: 10,
      isActive: true,
    });
  }

  // Create 2 MCQ questions + 1 short_calc question for Admin A
  const [q1] = await db
    .insert(questions)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      type: 'mcq',
      difficulty: 'easy',
      contentJson: {
        prompt_md: 'Công thức hóa học của nước là gì?',
        options: [
          { id: 'A', text_md: '$\\ce{H2O}$' },
          { id: 'B', text_md: '$\\ce{CO2}$' },
          { id: 'C', text_md: '$\\ce{NaCl}$' },
          { id: 'D', text_md: '$\\ce{H2SO4}$' },
        ],
      },
      answerKeyJson: { correct_option: 'A' },
      isPublished: true,
    })
    .returning({ id: questions.id });

  const [q2] = await db
    .insert(questions)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      type: 'mcq',
      difficulty: 'medium',
      contentJson: {
        prompt_md: 'Khối lượng mol của $\\ce{O2}$ là bao nhiêu g/mol?',
        options: [
          { id: 'A', text_md: '16' },
          { id: 'B', text_md: '32' },
          { id: 'C', text_md: '48' },
          { id: 'D', text_md: '64' },
        ],
      },
      answerKeyJson: { correct_option: 'B' },
      isPublished: true,
    })
    .returning({ id: questions.id });

  const [qShort] = await db
    .insert(questions)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      type: 'short_calc',
      difficulty: 'medium',
      contentJson: { prompt_md: 'Tính số mol trong 36g nước', unit: 'mol' },
      answerKeyJson: { expected_value: 2, tolerance: 0.01 },
      isPublished: true,
    })
    .returning({ id: questions.id });

  // Admin A valid published practice exam (2 MCQ + 1 short_calc -> only 2 MCQ extracted)
  const [exValid] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      category: 'practice',
      title: 'Luyện tập Nguyên tử & Mol',
      durationMinutes: 15,
      totalPoints: 10,
      isPublished: true,
    })
    .returning({ id: exams.id });
  adminAPracticeExamId = exValid!.id;

  await db.insert(examQuestions).values([
    { examId: adminAPracticeExamId, questionId: q1!.id, orderIndex: 1, points: 5 },
    { examId: adminAPracticeExamId, questionId: qShort!.id, orderIndex: 2, points: 2 },
    { examId: adminAPracticeExamId, questionId: q2!.id, orderIndex: 3, points: 5 },
  ]);

  // Admin A unpublished practice exam
  const [exUnpub] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      category: 'practice',
      title: 'Đề luyện tập nháp',
      durationMinutes: 15,
      totalPoints: 10,
      isPublished: false,
    })
    .returning({ id: exams.id });
  adminAUnpublishedExamId = exUnpub!.id;
  await db.insert(examQuestions).values([
    { examId: adminAUnpublishedExamId, questionId: q1!.id, orderIndex: 1, points: 10 },
  ]);

  // Admin A timed exam (category = 'chapter_test', published) -> must NOT be allowed
  const [exTimed] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      category: 'chapter_test',
      title: 'Kiểm tra 45 phút Chương 1',
      durationMinutes: 45,
      totalPoints: 10,
      isPublished: true,
    })
    .returning({ id: exams.id });
  adminATimedExamId = exTimed!.id;
  await db.insert(examQuestions).values([
    { examId: adminATimedExamId, questionId: q1!.id, orderIndex: 1, points: 10 },
  ]);

  // Admin A published practice exam with 0 MCQ questions (only short_calc)
  const [exNoMcq] = await db
    .insert(exams)
    .values({
      gradeId: 10,
      instructorId: adminA.id,
      category: 'practice',
      title: 'Đề chỉ có tự luận ngắn',
      durationMinutes: 15,
      totalPoints: 10,
      isPublished: true,
    })
    .returning({ id: exams.id });
  adminANoMcqExamId = exNoMcq!.id;
  await db.insert(examQuestions).values([
    { examId: adminANoMcqExamId, questionId: qShort!.id, orderIndex: 1, points: 10 },
  ]);

  // Admin B published practice exam
  const [exAdminB] = await db
    .insert(exams)
    .values({
      gradeId: 11,
      instructorId: adminB.id,
      category: 'practice',
      title: 'Luyện tập Cân bằng hóa học (Cô Mai)',
      durationMinutes: 15,
      totalPoints: 10,
      isPublished: true,
    })
    .returning({ id: exams.id });
  adminBPracticeExamId = exAdminB!.id;
  await db.insert(examQuestions).values([
    { examId: adminBPracticeExamId, questionId: q1!.id, orderIndex: 1, points: 10 },
  ]);

  app = await buildApp();
  await app.ready();

  ownerCookie = await loginCookie('owner_gr', 'OwnerGrPass#2026', 'chemora_admin_session', '10.12.0.1');
  adminACookie = await loginCookie('admin_a_gr', 'AdminAGrPass#2026', 'chemora_admin_session', '10.12.0.2');
  adminBCookie = await loginCookie('admin_b_gr', 'AdminBGrPass#2026', 'chemora_admin_session', '10.12.0.3');
  student1Cookie = await loginCookie('stu1_gr', 'Student1Gr#2026', 'chemora_student_session', '10.12.0.4');
  student2Cookie = await loginCookie('stu2_gr', 'Student2Gr#2026', 'chemora_student_session', '10.12.0.5');
  student3Cookie = await loginCookie('stu3_gr', 'Student3Gr#2026', 'chemora_student_session', '10.12.0.6');
});

after(async () => {
  if (app) await app.close();
  if (closeDbFn) await closeDbFn();
});

test('RBAC, source exam restrictions, speed_race full lifecycle, anti-leak, and leaderboard sorting', async () => {
  // 1. Owner gets 403 on admin game-rooms routes
  assert.equal(
    (await app.inject({ method: 'GET', url: '/api/v1/admin/rooms/sources', headers: { cookie: ownerCookie } })).statusCode,
    403,
  );
  assert.equal(
    (await app.inject({ method: 'GET', url: '/api/v1/admin/rooms', headers: { cookie: ownerCookie } })).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/admin/rooms',
        headers: { cookie: ownerCookie },
        payload: { title: 'Owner Room', source_exam_id: adminAPracticeExamId, mode: 'speed_race' },
      })
    ).statusCode,
    403,
  );

  // 2. Admin A sources only lists Admin A's published practice exams with >= 1 MCQ
  const sourcesRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/rooms/sources',
    headers: { cookie: adminACookie },
  });
  assert.equal(sourcesRes.statusCode, 200);
  const sources = sourcesRes.json().data as Array<{ id: string; mcq_count: number }>;
  assert.equal(sources.length, 1);
  assert.equal(sources[0]!.id, adminAPracticeExamId);
  assert.equal(sources[0]!.mcq_count, 2);

  // 3. Admin A cannot create room from timed exam, unpublished exam, 0-MCQ exam, or Admin B's exam
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/admin/rooms',
        headers: { cookie: adminACookie },
        payload: { title: 'Timed Leak Attempt', source_exam_id: adminATimedExamId, mode: 'speed_race' },
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/admin/rooms',
        headers: { cookie: adminACookie },
        payload: { title: 'Unpub Attempt', source_exam_id: adminAUnpublishedExamId, mode: 'speed_race' },
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/admin/rooms',
        headers: { cookie: adminACookie },
        payload: { title: 'No MCQ Attempt', source_exam_id: adminANoMcqExamId, mode: 'speed_race' },
      })
    ).statusCode,
    400,
  );
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/admin/rooms',
        headers: { cookie: adminACookie },
        payload: { title: 'Steal Admin B Exam', source_exam_id: adminBPracticeExamId, mode: 'speed_race' },
      })
    ).statusCode,
    404,
  );

  // 4. Admin A creates speed_race room from valid published practice MCQ exam
  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/rooms',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đấu trường Hóa 10 — Nhanh tay',
      source_exam_id: adminAPracticeExamId,
      mode: 'speed_race',
      question_time_seconds: 30,
    },
  });
  assert.equal(createRes.statusCode, 201);
  const createdRoom = createRes.json().data;
  assert.match(createdRoom.join_code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(createdRoom.status, 'waiting');
  assert.equal(createdRoom.total_questions, 2);
  assert.equal(createdRoom.question_time_seconds, 30);
  const roomId: string = createdRoom.id;
  const joinCode: string = createdRoom.join_code;

  // 5. Admin B gets 404 on viewing, starting, advancing, finishing Admin A's room
  for (const [method, suffix] of [
    ['GET', ''],
    ['POST', '/start'],
    ['POST', '/next'],
    ['POST', '/finish'],
  ] as const) {
    const res = await app.inject({
      method,
      url: `/api/v1/admin/rooms/${roomId}${suffix}`,
      headers: { cookie: adminBCookie },
    });
    assert.equal(res.statusCode, 404, `Admin B should get 404 for ${method} ${suffix}`);
  }

  // 6. Student cannot control admin endpoints (401 because admin cookie missing)
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/admin/rooms/${roomId}/start`,
        headers: { cookie: student1Cookie },
      })
    ).statusCode,
    401,
  );

  // 7. Invalid join code -> 404
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/student/rooms/join',
        headers: { cookie: student1Cookie },
        payload: { join_code: 'ZZZZ99' },
      })
    ).statusCode,
    404,
  );

  // 8. Student 1 & Student 2 join (case-insensitive + spaces)
  const join1Res = await app.inject({
    method: 'POST',
    url: '/api/v1/student/rooms/join',
    headers: { cookie: student1Cookie },
    payload: { join_code: `  ${joinCode.toLowerCase()}  ` },
  });
  assert.equal(join1Res.statusCode, 200);
  assert.equal(join1Res.json().data.room_id, roomId);
  assert.equal(join1Res.json().data.status, 'waiting');

  // Idempotent rejoin for Student 1
  const rejoin1Res = await app.inject({
    method: 'POST',
    url: '/api/v1/student/rooms/join',
    headers: { cookie: student1Cookie },
    payload: { join_code: joinCode },
  });
  assert.equal(rejoin1Res.statusCode, 200);
  assert.equal(rejoin1Res.json().data.room_id, roomId);

  const join2Res = await app.inject({
    method: 'POST',
    url: '/api/v1/student/rooms/join',
    headers: { cookie: student2Cookie },
    payload: { join_code: joinCode },
  });
  assert.equal(join2Res.statusCode, 200);

  // Student 3 (not joined) gets 403 on room state and answer submission
  assert.equal(
    (
      await app.inject({
        method: 'GET',
        url: `/api/v1/student/rooms/${roomId}`,
        headers: { cookie: student3Cookie },
      })
    ).statusCode,
    403,
  );
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/student/rooms/${roomId}/answers`,
        headers: { cookie: student3Cookie },
        payload: { question_index: 0, option_id: 'A' },
      })
    ).statusCode,
    403,
  );

  // Host cannot call /next while waiting -> 409
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/admin/rooms/${roomId}/next`,
        headers: { cookie: adminACookie },
      })
    ).statusCode,
    409,
  );

  // 9. Host starts room -> playing, question 0
  const startRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/rooms/${roomId}/start`,
    headers: { cookie: adminACookie },
  });
  assert.equal(startRes.statusCode, 200);
  const startedState = startRes.json().data;
  assert.equal(startedState.status, 'playing');
  assert.equal(startedState.current_question_index, 0);
  assert.ok(startedState.question_deadline_at);
  assert.equal(startedState.players.length, 2);
  assert.equal(startedState.current_question.correct_option, undefined);

  // Starting again -> 409
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/admin/rooms/${roomId}/start`,
        headers: { cookie: adminACookie },
      })
    ).statusCode,
    409,
  );

  // 10. Student 1 views live state before answering: NO correct_option leaked, NO email/username in leaderboard
  const stu1PreRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/rooms/${roomId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1PreRes.statusCode, 200);
  const stu1Pre = stu1PreRes.json().data;
  assert.equal(stu1Pre.current_question.index, 0);
  assert.equal(stu1Pre.current_question.correct_option, undefined);
  assert.equal(stu1Pre.round_correct_option, null);
  assert.equal(stu1Pre.my_answer, null);
  for (const row of stu1Pre.leaderboard) {
    assert.equal('email' in row, false);
    assert.equal('username' in row, false);
    assert.equal('student_id' in row, false);
  }

  // Invalid option -> 400
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/student/rooms/${roomId}/answers`,
        headers: { cookie: student1Cookie },
        payload: { question_index: 0, option_id: 'Z' },
      })
    ).statusCode,
    400,
  );

  // Wrong question_index -> 409
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/student/rooms/${roomId}/answers`,
        headers: { cookie: student1Cookie },
        payload: { question_index: 1, option_id: 'B' },
      })
    ).statusCode,
    409,
  );

  // 11. Student 1 answers Q0 correctly (A) -> 100..200 pts in speed_race; correct_option stays hidden while round is open
  const ans1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student1Cookie },
    payload: { question_index: 0, option_id: 'A' },
  });
  assert.equal(ans1Res.statusCode, 201);
  const ans1 = ans1Res.json().data;
  assert.equal(ans1.is_correct, true);
  assert.equal(ans1.correct_option, null);
  assert.ok(ans1.points_earned >= 100 && ans1.points_earned <= 200);
  assert.equal(ans1.my_score, ans1.points_earned);
  assert.equal(ans1.my_correct_count, 1);

  // Duplicate answer from Student 1 -> 409
  const dupRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student1Cookie },
    payload: { question_index: 0, option_id: 'A' },
  });
  assert.equal(dupRes.statusCode, 409);

  // Student 2 answers Q0 wrong (B) -> 0 pts; correct_option stays hidden before round deadline
  const ans2Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student2Cookie },
    payload: { question_index: 0, option_id: 'B' },
  });
  assert.equal(ans2Res.statusCode, 201);
  const ans2 = ans2Res.json().data;
  assert.equal(ans2.is_correct, false);
  assert.equal(ans2.points_earned, 0);
  assert.equal(ans2.correct_option, null);

  // Before round deadline, GET room state must NOT reveal round_correct_option even after answering
  const stu2MidRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/rooms/${roomId}`,
    headers: { cookie: student2Cookie },
  });
  assert.equal(stu2MidRes.statusCode, 200);
  assert.equal(stu2MidRes.json().data.round_correct_option, null);
  assert.equal(stu2MidRes.json().data.my_answer.correct_option, null);

  // Host state shows answered_count = 2 and sorted players
  const hostMidRes = await app.inject({
    method: 'GET',
    url: `/api/v1/admin/rooms/${roomId}`,
    headers: { cookie: adminACookie },
  });
  assert.equal(hostMidRes.statusCode, 200);
  const hostMid = hostMidRes.json().data;
  assert.equal(hostMid.answered_count, 2);
  assert.equal(hostMid.players[0].display_name, 'Nguyễn Minh Anh');
  assert.equal(hostMid.players[1].display_name, 'Trần Quốc Bảo');

  // 12. Host advances to Q1
  const next1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/rooms/${roomId}/next`,
    headers: { cookie: adminACookie },
  });
  assert.equal(next1Res.statusCode, 200);
  assert.equal(next1Res.json().data.status, 'playing');
  assert.equal(next1Res.json().data.current_question_index, 1);
  assert.equal(next1Res.json().data.answered_count, 0);

  // Student 2 answers Q1 correctly (B)
  const ans2Q1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student2Cookie },
    payload: { question_index: 1, option_id: 'B' },
  });
  assert.equal(ans2Q1Res.statusCode, 201);
  assert.equal(ans2Q1Res.json().data.is_correct, true);

  // Student 1 answers Q1 correctly (B) as well -> total 2 correct
  const ans1Q1Res = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student1Cookie },
    payload: { question_index: 1, option_id: 'B' },
  });
  assert.equal(ans1Q1Res.statusCode, 201);
  assert.equal(ans1Q1Res.json().data.my_correct_count, 2);

  // 13. Host advances past last question -> finishes room
  const finishByNextRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/rooms/${roomId}/next`,
    headers: { cookie: adminACookie },
  });
  assert.equal(finishByNextRes.statusCode, 200);
  const finishedState = finishByNextRes.json().data;
  assert.equal(finishedState.status, 'finished');
  assert.ok(finishedState.finished_at);
  assert.equal(finishedState.players[0].display_name, 'Nguyễn Minh Anh');
  assert.equal(finishedState.players[0].correct_count, 2);
  assert.equal(finishedState.players[1].display_name, 'Trần Quốc Bảo');
  assert.equal(finishedState.players[1].correct_count, 1);

  // Advancing finished room -> 409
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/admin/rooms/${roomId}/next`,
        headers: { cookie: adminACookie },
      })
    ).statusCode,
    409,
  );

  // Joining finished room -> 409 (both for new student and existing student)
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/student/rooms/join',
        headers: { cookie: student3Cookie },
        payload: { join_code: joinCode },
      })
    ).statusCode,
    409,
  );
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/student/rooms/join',
        headers: { cookie: student1Cookie },
        payload: { join_code: joinCode },
      })
    ).statusCode,
    409,
  );

  // Student 1 can still view final standings and list of joined rooms
  const stu1FinalRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/rooms/${roomId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1FinalRes.statusCode, 200);
  assert.equal(stu1FinalRes.json().data.status, 'finished');
  assert.equal(stu1FinalRes.json().data.my_rank, 1);

  const stu1ListRes = await app.inject({
    method: 'GET',
    url: '/api/v1/student/rooms',
    headers: { cookie: student1Cookie },
  });
  assert.equal(stu1ListRes.statusCode, 200);
  assert.equal(stu1ListRes.json().data.length, 1);
  assert.equal(stu1ListRes.json().data[0].id, roomId);
});

test('knowledge_duel awards flat 100 pts per correct answer and host can finish early', async () => {
  const createRes = await app.inject({
    method: 'POST',
    url: '/api/v1/admin/rooms',
    headers: { cookie: adminACookie },
    payload: {
      title: 'Đấu kiến thức Hóa 10',
      source_exam_id: adminAPracticeExamId,
      mode: 'knowledge_duel',
      question_time_seconds: 20,
    },
  });
  assert.equal(createRes.statusCode, 201);
  const { id: roomId, join_code: joinCode } = createRes.json().data;

  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: '/api/v1/student/rooms/join',
        headers: { cookie: student1Cookie },
        payload: { join_code: joinCode },
      })
    ).statusCode,
    200,
  );

  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/admin/rooms/${roomId}/start`,
        headers: { cookie: adminACookie },
      })
    ).statusCode,
    200,
  );

  const ansRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student1Cookie },
    payload: { question_index: 0, option_id: 'A' },
  });
  assert.equal(ansRes.statusCode, 201);
  assert.equal(ansRes.json().data.points_earned, 100);
  assert.equal(ansRes.json().data.my_score, 100);
  assert.equal(ansRes.json().data.correct_option, null);

  // Advance to Q1 and force deadline 200ms past: answer reveal is shown AND late submission is strictly rejected (409)
  assert.equal(
    (
      await app.inject({
        method: 'POST',
        url: `/api/v1/admin/rooms/${roomId}/next`,
        headers: { cookie: adminACookie },
      })
    ).statusCode,
    200,
  );

  const { db } = await import('../src/db/index.js');
  const { gameRooms } = await import('../src/db/schema.js');
  const { eq } = await import('drizzle-orm');
  db.update(gameRooms)
    .set({ questionDeadlineAt: new Date(Date.now() - 200) })
    .where(eq(gameRooms.id, roomId))
    .run();

  const revealedRes = await app.inject({
    method: 'GET',
    url: `/api/v1/student/rooms/${roomId}`,
    headers: { cookie: student1Cookie },
  });
  assert.equal(revealedRes.statusCode, 200);
  assert.equal(revealedRes.json().data.round_correct_option, 'B');

  const lateAnsRes = await app.inject({
    method: 'POST',
    url: `/api/v1/student/rooms/${roomId}/answers`,
    headers: { cookie: student1Cookie },
    payload: { question_index: 1, option_id: 'B' },
  });
  assert.equal(lateAnsRes.statusCode, 409);

  // Host finishes early via POST /finish
  const finishRes = await app.inject({
    method: 'POST',
    url: `/api/v1/admin/rooms/${roomId}/finish`,
    headers: { cookie: adminACookie },
  });
  assert.equal(finishRes.statusCode, 200);
  assert.equal(finishRes.json().data.status, 'finished');
  assert.ok(finishRes.json().data.finished_at);

  // Host room list has both rooms ordered newest first
  const hostListRes = await app.inject({
    method: 'GET',
    url: '/api/v1/admin/rooms',
    headers: { cookie: adminACookie },
  });
  assert.equal(hostListRes.statusCode, 200);
  assert.equal(hostListRes.json().data.length, 2);
  assert.equal(hostListRes.json().data[0].id, roomId);
});
