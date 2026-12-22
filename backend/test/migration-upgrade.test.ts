import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

const MIGRATIONS_DIR = path.resolve('src/db/migrations');

function execMigrationSql(sqlite: Database.Database, filename: string): void {
  const raw = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8');
  const statements = raw
    .split('--> statement-breakpoint')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const stmt of statements) {
    sqlite.exec(stmt);
  }
}

test('fresh Drizzle migrate succeeds with FK ON and CHECK constraint on teachers.role', () => {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite);

  migrate(db, { migrationsFolder: MIGRATIONS_DIR });

  const grades = sqlite.prepare('SELECT id FROM grades ORDER BY id').all() as Array<{ id: number }>;
  assert.deepEqual(
    grades.map((g) => g.id),
    [10, 11, 12],
  );

  assert.throws(() => {
    sqlite
      .prepare(
        `INSERT INTO teachers (id, email, username, password_hash, full_name, role, is_active, created_at)
         VALUES ('t-bad', 'bad@example.com', 'bad_role', 'hash', 'Bad', 'teacher', 1, 1000)`,
      )
      .run();
  }, /CHECK constraint failed/);

  const fkIssues = sqlite.pragma('foreign_key_check') as unknown[];
  assert.equal(fkIssues.length, 0);
  sqlite.close();
});

test('upgrade 0000..0003 -> 0004 maps roles safely, revokes staff sessions, preserves FTS and learner history, and leaves legacy ownership null', () => {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');

  execMigrationSql(sqlite, '0000_init_chemora_sqlite.sql');
  execMigrationSql(sqlite, '0001_student_accounts_and_progress.sql');
  execMigrationSql(sqlite, '0002_account_usernames.sql');
  execMigrationSql(sqlite, '0003_staff_password_change.sql');

  // Seed legacy data before 0004
  sqlite
    .prepare(
      `INSERT INTO grades (id, name, slug, color_token) VALUES
        (10, 'Hóa học 10', 'hoa-10', 'grade-10'),
        (11, 'Hóa học 11', 'hoa-11', 'grade-11'),
        (12, 'Hóa học 12', 'hoa-12', 'grade-12')`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO teachers (id, email, username, password_hash, full_name, role, is_active, must_change_password, created_at) VALUES
        ('t-owner', 'owner@legacy.local', 'admin', 'hash-owner', 'Owner Legacy', 'super_admin', 1, 0, 1000),
        ('t-teacher', 'teacher@legacy.local', 'gv_old', 'hash-teacher', 'Teacher Legacy', 'teacher', 1, 0, 1001),
        ('t-teacher-off', 'teacher-off@legacy.local', NULL, 'hash-off', 'Inactive Teacher', 'teacher', 0, 1, 1002),
        ('t-admin', 'admin2@legacy.local', 'adm_old', 'hash-admin', 'Admin Legacy', 'admin', 1, 1, 1003),
        ('t-editor', 'editor@legacy.local', 'ed_old', 'hash-editor', 'Editor Legacy', 'editor', 1, 0, 1004),
        ('t-unknown', 'weird@legacy.local', 'weird_old', 'hash-weird', 'Unknown Role', 'mystery', 1, 0, 1005)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO teacher_sessions (id, teacher_id, expires_at, created_at) VALUES
        ('sess-owner', 't-owner', 9999999999999, 1000),
        ('sess-teacher', 't-teacher', 9999999999999, 1000)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO students (id, email, username, password_hash, full_name, grade_id, is_active, created_at) VALUES
        ('s-1', 'hs1@legacy.local', 'hs_one', 'hash-s1', 'Học sinh 1', 10, 1, 1000)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO student_sessions (id, student_id, expires_at, created_at) VALUES
        ('ss-1', 's-1', 9999999999999, 1000)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO chapters (id, grade_id, order_index, symbol, title, slug, is_published) VALUES
        ('ch-1', 10, 1, 'Na', 'Cấu tạo nguyên tử', 'cau-tao-nguyen-tu', 1)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO lessons (id, chapter_id, order_index, title, slug, content_md, is_published, updated_by, updated_at) VALUES
        ('ls-1', 'ch-1', 1, 'Thành phần nguyên tử', 'thanh-phan-nguyen-tu', 'Nội dung proton và electron', 1, 't-teacher', 2000)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO lesson_progress (student_id, lesson_id, status, last_viewed_at, completed_at) VALUES
        ('s-1', 'ls-1', 'completed', 2100, 2100)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO questions (id, grade_id, chapter_id, type, difficulty, content_json, answer_key_json, is_published, created_at) VALUES
        ('q-1', 10, 'ch-1', 'mcq', 'easy', '{"prompt_md":"H2O","options":[{"id":"A","text_md":"Nước"}]}', '{"correct_option":"A"}', 1, 2000)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO exams (id, grade_id, chapter_id, category, title, duration_minutes, total_points, shuffle_questions, is_published) VALUES
        ('ex-1', 10, 'ch-1', 'practice', 'Đề cũ 1', 15, 10, 1, 1)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO exam_questions (exam_id, question_id, order_index, points) VALUES
        ('ex-1', 'q-1', 1, 10)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO exam_attempts (id, exam_id, student_id, student_name, status, score, max_score, correct_count, started_at, expires_at, submitted_at) VALUES
        ('att-1', 'ex-1', 's-1', 'Học sinh 1', 'submitted', 10, 10, 1, 3000, 4000, 3500)`,
    )
    .run();

  sqlite
    .prepare(
      `INSERT INTO attempt_answers (attempt_id, question_id, submitted_answer_json, is_correct, earned_points) VALUES
        ('att-1', 'q-1', '{"value":"A"}', 1, 10)`,
    )
    .run();

  // Apply 0004 upgrade with foreign_keys = ON
  execMigrationSql(sqlite, '0004_three_roles_workspaces.sql');

  const teachersAfter = sqlite
    .prepare(
      'SELECT id, username, password_hash, role, is_active, pending_review, must_change_password FROM teachers ORDER BY created_at',
    )
    .all() as Array<{
    id: string;
    username: string | null;
    password_hash: string;
    role: string;
    is_active: number;
    pending_review: number;
    must_change_password: number;
  }>;

  const byId = new Map(teachersAfter.map((t) => [t.id, t]));
  assert.deepEqual(byId.get('t-owner'), {
    id: 't-owner',
    username: 'admin',
    password_hash: 'hash-owner',
    role: 'owner',
    is_active: 1,
    pending_review: 0,
    must_change_password: 0,
  });
  assert.deepEqual(byId.get('t-teacher'), {
    id: 't-teacher',
    username: 'gv_old',
    password_hash: 'hash-teacher',
    role: 'admin',
    is_active: 1,
    pending_review: 0,
    must_change_password: 0,
  });
  assert.deepEqual(byId.get('t-teacher-off'), {
    id: 't-teacher-off',
    username: null,
    password_hash: 'hash-off',
    role: 'admin',
    is_active: 0,
    pending_review: 0,
    must_change_password: 1,
  });
  assert.deepEqual(byId.get('t-admin'), {
    id: 't-admin',
    username: 'adm_old',
    password_hash: 'hash-admin',
    role: 'admin',
    is_active: 1,
    pending_review: 0,
    must_change_password: 1,
  });
  assert.deepEqual(byId.get('t-editor'), {
    id: 't-editor',
    username: 'ed_old',
    password_hash: 'hash-editor',
    role: 'admin',
    is_active: 0,
    pending_review: 1,
    must_change_password: 0,
  });
  assert.deepEqual(byId.get('t-unknown'), {
    id: 't-unknown',
    username: 'weird_old',
    password_hash: 'hash-weird',
    role: 'admin',
    is_active: 0,
    pending_review: 0,
    must_change_password: 0,
  });

  // Legacy staff sessions revoked, student session preserved
  const staffSessionsCount = (
    sqlite.prepare('SELECT COUNT(*) AS c FROM teacher_sessions').get() as { c: number }
  ).c;
  const studentSessionsCount = (
    sqlite.prepare('SELECT COUNT(*) AS c FROM student_sessions').get() as { c: number }
  ).c;
  assert.equal(staffSessionsCount, 0);
  assert.equal(studentSessionsCount, 1);

  // Legacy content remains published and unassigned (instructor_id IS NULL even though updated_by was t-teacher)
  const ch = sqlite
    .prepare('SELECT instructor_id, is_published FROM chapters WHERE id = ?')
    .get('ch-1') as { instructor_id: string | null; is_published: number };
  const ls = sqlite
    .prepare('SELECT instructor_id, updated_by, is_published FROM lessons WHERE id = ?')
    .get('ls-1') as { instructor_id: string | null; updated_by: string; is_published: number };
  const ex = sqlite
    .prepare('SELECT instructor_id, is_published FROM exams WHERE id = ?')
    .get('ex-1') as { instructor_id: string | null; is_published: number };
  assert.equal(ch.instructor_id, null);
  assert.equal(ch.is_published, 1);
  assert.equal(ls.instructor_id, null);
  assert.equal(ls.updated_by, 't-teacher');
  assert.equal(ls.is_published, 1);
  assert.equal(ex.instructor_id, null);
  assert.equal(ex.is_published, 1);

  // Learner progress & exam attempt preserved
  const prog = sqlite
    .prepare('SELECT status FROM lesson_progress WHERE student_id = ? AND lesson_id = ?')
    .get('s-1', 'ls-1') as { status: string };
  assert.equal(prog.status, 'completed');
  const att = sqlite
    .prepare('SELECT score, is_overtime, draft_answers_json FROM exam_attempts WHERE id = ?')
    .get('att-1') as { score: number; is_overtime: number; draft_answers_json: string | null };
  assert.equal(att.score, 10);
  assert.equal(att.is_overtime, 0);
  assert.equal(att.draft_answers_json, null);

  // FTS5 triggers on lessons still work after ALTER TABLE
  const ftsHits = sqlite
    .prepare("SELECT title FROM lessons_fts WHERE lessons_fts MATCH 'proton'")
    .all() as Array<{ title: string }>;
  assert.equal(ftsHits.length, 1);
  sqlite
    .prepare("UPDATE lessons SET content_md = 'Nội dung neutron mới' WHERE id = 'ls-1'")
    .run();
  const ftsHitsAfter = sqlite
    .prepare("SELECT title FROM lessons_fts WHERE lessons_fts MATCH 'neutron'")
    .all() as Array<{ title: string }>;
  assert.equal(ftsHitsAfter.length, 1);

  // Apply 0005 learning_foundation upgrade on top of existing 0004 data
  execMigrationSql(sqlite, '0005_learning_foundation.sql');

  // Verify existing question keeps bank_item_id = NULL and ON DELETE SET NULL works cleanly
  const qBefore = sqlite
    .prepare('SELECT bank_item_id FROM questions WHERE id = ?')
    .get('q-1') as { bank_item_id: string | null };
  assert.equal(qBefore.bank_item_id, null);

  sqlite
    .prepare(
      `INSERT INTO question_bank_items (id, instructor_id, grade_id, chapter_id, topic, type, difficulty, content_json, answer_key_json, default_points, created_at, updated_at)
       VALUES ('qb-1', 't-teacher', 10, 'ch-1', 'Cấu tạo nguyên tử', 'mcq', 'easy', '{"prompt_md":"P","options":[{"id":"A","text_md":"1"},{"id":"B","text_md":"2"}]}', '{"correct_option":"A"}', 0.25, 5000, 5000)`,
    )
    .run();
  sqlite.prepare(`UPDATE questions SET bank_item_id = 'qb-1' WHERE id = 'q-1'`).run();
  sqlite.prepare(`DELETE FROM question_bank_items WHERE id = 'qb-1'`).run();

  const qAfter = sqlite
    .prepare('SELECT bank_item_id FROM questions WHERE id = ?')
    .get('q-1') as { bank_item_id: string | null };
  assert.equal(qAfter.bank_item_id, null);

  // Apply 0006 personalization_quizzes upgrade
  execMigrationSql(sqlite, '0006_personalization_quizzes.sql');
  const lqTable = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'lesson_quizzes'")
    .get() as { name: string } | undefined;
  assert.equal(lqTable?.name, 'lesson_quizzes');

  // Apply 0007 chemora_lab_results upgrade
  execMigrationSql(sqlite, '0007_chemora_lab_results.sql');
  const labTable = sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'student_lab_results'")
    .get() as { name: string } | undefined;
  assert.equal(labTable?.name, 'student_lab_results');

  // Apply 0008 classes_and_assignments upgrade
  execMigrationSql(sqlite, '0008_classes_and_assignments.sql');
  const classTables = sqlite
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('classes','class_members','class_assignments','assignment_submissions')",
    )
    .all() as Array<{ name: string }>;
  assert.equal(classTables.length, 4);

  // Apply 0009 everyday_chemistry upgrade on populated legacy data
  execMigrationSql(sqlite, '0009_everyday_chemistry.sql');
  const legacyLesson = sqlite
    .prepare('SELECT lesson_kind FROM lessons WHERE id = ?')
    .get('ls-1') as { lesson_kind: string };
  assert.equal(legacyLesson.lesson_kind, 'curriculum');

  // FTS5 triggers on lessons remain intact after 0009 ALTER TABLE
  sqlite
    .prepare("UPDATE lessons SET lesson_kind = 'everyday', content_md = 'Nội dung gỉ sắt oxi hóa' WHERE id = 'ls-1'")
    .run();
  const ftsAfter0009 = sqlite
    .prepare("SELECT title FROM lessons_fts WHERE lessons_fts MATCH 'oxi'")
    .all() as Array<{ title: string }>;
  assert.equal(ftsAfter0009.length, 1);

  // Foreign key check clean
  const fkIssues = sqlite.pragma('foreign_key_check') as unknown[];
  assert.equal(fkIssues.length, 0);
  sqlite.close();
});
