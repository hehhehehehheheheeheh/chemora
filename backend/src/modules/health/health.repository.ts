import { eq } from 'drizzle-orm';
import { db, sqlite } from '../../db/index.js';
import { siteSettings } from '../../db/schema.js';

const REQUIRED_CORE_TABLES = [
  'teachers',
  'students',
  'grades',
  'chapters',
  'lessons',
  'exams',
  'materials',
  'material_files',
  'game_rooms',
  'game_room_players',
  'game_room_answers',
  'system_audit_logs',
  'question_bank_items',
  'mistake_reviews',
  'student_bookmarks',
  'lesson_quizzes',
  'student_lab_results',
  'classes',
  'class_members',
  'class_assignments',
  'assignment_submissions',
];

export interface DbPingResult {
  up: boolean;
  schemaReady: boolean;
  journalMode: string | null;
}

export async function pingDatabase(): Promise<DbPingResult> {
  try {
    const row = sqlite.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    if (row?.ok !== 1) {
      return { up: false, schemaReady: false, journalMode: null };
    }

    const journalMode = sqlite.pragma('journal_mode', { simple: true });
    const placeholders = REQUIRED_CORE_TABLES.map(() => '?').join(',');
    const existingTables = sqlite
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders})`)
      .all(...REQUIRED_CORE_TABLES) as { name: string }[];

    const hasColumn = (
      tableName:
        | 'teachers'
        | 'students'
        | 'chapters'
        | 'lessons'
        | 'exams'
        | 'exam_attempts'
        | 'questions',
      columnName: string,
    ): boolean => {
      const cols = sqlite.prepare(`PRAGMA table_info('${tableName}')`).all() as { name: string }[];
      return cols.some((col) => col.name === columnName);
    };

    const schemaReady =
      existingTables.length === REQUIRED_CORE_TABLES.length &&
      hasColumn('teachers', 'username') &&
      hasColumn('teachers', 'must_change_password') &&
      hasColumn('teachers', 'pending_review') &&
      hasColumn('students', 'username') &&
      hasColumn('chapters', 'instructor_id') &&
      hasColumn('lessons', 'instructor_id') &&
      hasColumn('lessons', 'lesson_kind') &&
      hasColumn('exams', 'instructor_id') &&
      hasColumn('exam_attempts', 'draft_answers_json') &&
      hasColumn('questions', 'bank_item_id');

    return {
      up: true,
      schemaReady,
      journalMode: typeof journalMode === 'string' ? journalMode : null,
    };
  } catch {
    return {
      up: false,
      schemaReady: false,
      journalMode: null,
    };
  }
}

export function isStudentRegistrationAllowed(): boolean {
  try {
    const row = db
      .select({ valueJson: siteSettings.valueJson })
      .from(siteSettings)
      .where(eq(siteSettings.key, 'allow_student_registration'))
      .get();
    if (!row) return true;
    return row.valueJson?.enabled !== false;
  } catch {
    return false;
  }
}
