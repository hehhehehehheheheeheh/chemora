import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  blob,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';

export type StaffRole = 'owner' | 'admin';
export type LessonKind = 'curriculum' | 'everyday';
export type LessonProgressStatus = 'in_progress' | 'completed';
export type QuestionType = 'mcq' | 'true_false_4' | 'short_calc' | 'essay' | 'matching';
export type QuestionDifficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type VideoSourceType = 'youtube_unlisted' | 'r2_mp4' | 'hls_stream';
export type ExamCategory = 'practice' | 'chapter_test' | 'semester' | 'thpt_mock';
export type AttemptStatus = 'in_progress' | 'submitted';
export type GameMode = 'wheel' | 'fastest' | 'cipher' | 'molecule_race' | 'knowledge_door';
export type MaterialKind = 'roadmap' | 'curriculum' | 'outline';
export type GameRoomMode = 'speed_race' | 'knowledge_duel';
export type GameRoomStatus = 'waiting' | 'playing' | 'finished';
export type BookmarkKind = 'formula' | 'lesson' | 'material';

export interface RoadmapStep {
  order_index: number;
  title: string;
  summary?: string | null;
  lesson_id?: string | null;
}

// 2.1. Tài khoản hệ thống (Owner) & Giáo viên (Admin)

export const teachers = sqliteTable('teachers', {
  id: text('id').primaryKey().$defaultFn(() => randomUUID()),
  email: text('email').notNull().unique(),
  username: text('username').unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  mustChangePassword: integer('must_change_password', { mode: 'boolean' }).notNull().default(false),
  pendingReview: integer('pending_review', { mode: 'boolean' }).notNull().default(false),
  role: text('role').$type<StaffRole>().notNull().default('admin'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const teacherSessions = sqliteTable(
  'teacher_sessions',
  {
    id: text('id').primaryKey(), // SHA-256 hash of random session token
    teacherId: text('teacher_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_teacher_sessions_expires_at').on(table.expiresAt)],
);

// 2.2. Học liệu Hóa 10, 11, 12 & Thư viện Video

export const grades = sqliteTable('grades', {
  id: integer('id').primaryKey(), // 10, 11, 12
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  colorToken: text('color_token').notNull(),
});

// 2.1b. Tài khoản Học sinh & Phiên đăng nhập tách biệt

export const students = sqliteTable('students', {
  id: text('id').primaryKey().$defaultFn(() => randomUUID()),
  email: text('email').notNull().unique(),
  username: text('username').unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  gradeId: integer('grade_id').references(() => grades.id, { onDelete: 'set null' }),
  learningGoal: text('learning_goal'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const studentSessions = sqliteTable(
  'student_sessions',
  {
    id: text('id').primaryKey(), // SHA-256 hash of random student session token
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_student_sessions_expires_at').on(table.expiresAt)],
);

export const chapters = sqliteTable(
  'chapters',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    gradeId: integer('grade_id')
      .notNull()
      .references(() => grades.id),
    instructorId: text('instructor_id').references(() => teachers.id, { onDelete: 'set null' }),
    orderIndex: integer('order_index').notNull(),
    symbol: text('symbol'),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => [index('idx_chapters_instructor').on(table.instructorId, table.gradeId)],
);

export const lessons = sqliteTable(
  'lessons',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    chapterId: text('chapter_id')
      .notNull()
      .references(() => chapters.id, { onDelete: 'cascade' }),
    instructorId: text('instructor_id').references(() => teachers.id, { onDelete: 'set null' }),
    orderIndex: integer('order_index').notNull(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    summary: text('summary'),
    contentMd: text('content_md').notNull(),
    mindmapUrl: text('mindmap_url'),
    estimatedMinutes: integer('estimated_minutes').notNull().default(15),
    lessonKind: text('lesson_kind').$type<LessonKind>().notNull().default('curriculum'),
    isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(false),
    updatedBy: text('updated_by').references(() => teachers.id, { onDelete: 'set null' }),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_lessons_chapter_pub').on(table.chapterId, table.isPublished, table.orderIndex),
    index('idx_lessons_title').on(table.title),
    index('idx_lessons_instructor').on(table.instructorId, table.chapterId),
  ],
);

export const lessonProgress = sqliteTable(
  'lesson_progress',
  {
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    lessonId: text('lesson_id')
      .notNull()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    status: text('status').$type<LessonProgressStatus>().notNull().default('in_progress'),
    lastViewedAt: integer('last_viewed_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    primaryKey({ columns: [table.studentId, table.lessonId] }),
    index('idx_lesson_progress_student_viewed').on(table.studentId, table.lastViewedAt),
  ],
);

export const videos = sqliteTable('videos', {
  id: text('id').primaryKey().$defaultFn(() => randomUUID()),
  gradeId: integer('grade_id')
    .notNull()
    .references(() => grades.id),
  chapterId: text('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
  lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  sourceType: text('source_type').$type<VideoSourceType>().notNull(),
  sourceUrl: text('source_url').notNull(),
  thumbnailUrl: text('thumbnail_url'),
  durationSeconds: integer('duration_seconds').notNull().default(0),
  isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

// 2.2b. Lộ trình, Giáo trình & Đề cương (Materials + tách riêng tệp PDF)

export const materials = sqliteTable(
  'materials',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    instructorId: text('instructor_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<MaterialKind>().notNull(),
    gradeId: integer('grade_id')
      .notNull()
      .references(() => grades.id),
    title: text('title').notNull(),
    summary: text('summary'),
    bodyMd: text('body_md'),
    roadmapStepsJson: text('roadmap_steps_json', { mode: 'json' }).$type<RoadmapStep[]>(),
    pdfFilename: text('pdf_filename'),
    pdfSizeBytes: integer('pdf_size_bytes'),
    isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_materials_instructor').on(table.instructorId, table.gradeId, table.kind),
    index('idx_materials_published').on(table.isPublished, table.gradeId, table.kind),
  ],
);

export const materialFiles = sqliteTable('material_files', {
  materialId: text('material_id')
    .primaryKey()
    .references(() => materials.id, { onDelete: 'cascade' }),
  mimeType: text('mime_type').notNull().default('application/pdf'),
  content: blob('content', { mode: 'buffer' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

// 2.3. Ngân hàng câu hỏi độc lập (Giáo viên) & Bản sao câu hỏi trong đề thi (Tách biệt đáp án)

export const questionBankItems = sqliteTable(
  'question_bank_items',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    instructorId: text('instructor_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    gradeId: integer('grade_id')
      .notNull()
      .references(() => grades.id),
    chapterId: text('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    topic: text('topic').notNull(),
    type: text('type').$type<QuestionType>().notNull(),
    difficulty: text('difficulty').$type<QuestionDifficulty>().notNull(),
    contentJson: text('content_json', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    answerKeyJson: text('answer_key_json', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull(),
    explanationMd: text('explanation_md'),
    defaultPoints: real('default_points').notNull().default(0.25),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_question_bank_instructor_filter').on(
      table.instructorId,
      table.gradeId,
      table.topic,
      table.type,
      table.difficulty,
    ),
  ],
);

export const questions = sqliteTable(
  'questions',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    gradeId: integer('grade_id')
      .notNull()
      .references(() => grades.id),
    chapterId: text('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    lessonId: text('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    instructorId: text('instructor_id').references(() => teachers.id, { onDelete: 'set null' }),
    bankItemId: text('bank_item_id').references(() => questionBankItems.id, {
      onDelete: 'set null',
    }),
    type: text('type').$type<QuestionType>().notNull(),
    difficulty: text('difficulty').$type<QuestionDifficulty>().notNull(),
    // PUBLIC payload (never contains correct answers)
    contentJson: text('content_json', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    // SERVER-ONLY secret grading fields (never select in /api/v1/public/* before submission)
    answerKeyJson: text('answer_key_json', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull(),
    explanationMd: text('explanation_md'),
    tags: text('tags', { mode: 'json' }).$type<string[]>(),
    isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_questions_filter')
      .on(table.gradeId, table.chapterId, table.type, table.difficulty)
      .where(sql`${table.isPublished} = 1`),
    index('idx_questions_instructor').on(table.instructorId),
    index('idx_questions_bank_item').on(table.bankItemId),
  ],
);

// Explicit column projection for all /api/v1/student/* pre-submission queries on questions
export const PUBLIC_QUESTION_COLUMNS = {
  id: questions.id,
  gradeId: questions.gradeId,
  chapterId: questions.chapterId,
  lessonId: questions.lessonId,
  type: questions.type,
  difficulty: questions.difficulty,
  contentJson: questions.contentJson,
  tags: questions.tags,
} as const;

// 2.4. Hệ thống Ôn thi & Chấm điểm phía máy chủ

export const exams = sqliteTable(
  'exams',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    gradeId: integer('grade_id')
      .notNull()
      .references(() => grades.id),
    chapterId: text('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    instructorId: text('instructor_id').references(() => teachers.id, { onDelete: 'set null' }),
    category: text('category').$type<ExamCategory>().notNull(),
    title: text('title').notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(45),
    totalPoints: real('total_points').notNull().default(10.0),
    // SQL column keeps legacy default true to avoid rebuilding exams in 0004; API exam creation explicitly defaults to false
    shuffleQuestions: integer('shuffle_questions', { mode: 'boolean' }).notNull().default(true),
    isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => [index('idx_exams_instructor').on(table.instructorId, table.isPublished)],
);

export const examQuestions = sqliteTable(
  'exam_questions',
  {
    examId: text('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'restrict' }),
    orderIndex: integer('order_index').notNull(),
    points: real('points').notNull().default(0.25),
  },
  (table) => [primaryKey({ columns: [table.examId, table.questionId] })],
);

export const examAttempts = sqliteTable(
  'exam_attempts',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    examId: text('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    studentId: text('student_id').references(() => students.id, { onDelete: 'cascade' }),
    studentName: text('student_name'),
    status: text('status').$type<AttemptStatus>().notNull().default('in_progress'),
    score: real('score'),
    maxScore: real('max_score').notNull(),
    correctCount: integer('correct_count').notNull().default(0),
    draftAnswersJson: text('draft_answers_json', { mode: 'json' }).$type<Record<string, unknown>>(),
    isOvertime: integer('is_overtime', { mode: 'boolean' }).notNull().default(false),
    startedAt: integer('started_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    submittedAt: integer('submitted_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    index('idx_attempts_exam_status').on(table.examId, table.status, table.submittedAt),
    index('idx_attempts_student_started').on(table.studentId, table.startedAt),
  ],
);

export const attemptAnswers = sqliteTable(
  'attempt_answers',
  {
    attemptId: text('attempt_id')
      .notNull()
      .references(() => examAttempts.id, { onDelete: 'cascade' }),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'restrict' }),
    submittedAnswerJson: text('submitted_answer_json', { mode: 'json' })
      .$type<Record<string, unknown>>()
      .notNull(),
    isCorrect: integer('is_correct', { mode: 'boolean' }),
    earnedPoints: real('earned_points').notNull().default(0.0),
  },
  (table) => [primaryKey({ columns: [table.attemptId, table.questionId] })],
);

// 2.5. Trò chơi lịch sử (giữ nguyên) & Phòng trò chơi trực tuyến theo mã

export const games = sqliteTable('games', {
  id: text('id').primaryKey().$defaultFn(() => randomUUID()),
  mode: text('mode').$type<GameMode>().notNull(),
  title: text('title').notNull(),
  gradeId: integer('grade_id').references(() => grades.id, { onDelete: 'set null' }),
  chapterId: text('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
  configJson: text('config_json', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  isPublished: integer('is_published', { mode: 'boolean' }).notNull().default(true),
});

export const gameSessions = sqliteTable('game_sessions', {
  id: text('id').primaryKey().$defaultFn(() => randomUUID()),
  gameId: text('game_id')
    .notNull()
    .references(() => games.id, { onDelete: 'cascade' }),
  studentId: text('student_id').references(() => students.id, { onDelete: 'cascade' }),
  questionIdsJson: text('question_ids_json', { mode: 'json' }).$type<string[]>().notNull(),
  status: text('status').$type<AttemptStatus>().notNull().default('in_progress'),
  score: integer('score').notNull().default(0),
  startedAt: integer('started_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
  expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
});

export const gameRooms = sqliteTable(
  'game_rooms',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    joinCode: text('join_code').notNull().unique(),
    hostId: text('host_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    sourceExamId: text('source_exam_id').references(() => exams.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    mode: text('mode').$type<GameRoomMode>().notNull(),
    questionIdsJson: text('question_ids_json', { mode: 'json' }).$type<string[]>().notNull(),
    questionTimeSeconds: integer('question_time_seconds').notNull().default(20),
    status: text('status').$type<GameRoomStatus>().notNull().default('waiting'),
    currentQuestionIndex: integer('current_question_index').notNull().default(-1),
    questionStartedAt: integer('question_started_at', { mode: 'timestamp_ms' }),
    questionDeadlineAt: integer('question_deadline_at', { mode: 'timestamp_ms' }),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_game_rooms_host').on(table.hostId, table.createdAt)],
);

export const gameRoomPlayers = sqliteTable(
  'game_room_players',
  {
    roomId: text('room_id')
      .notNull()
      .references(() => gameRooms.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    displayName: text('display_name').notNull(),
    score: integer('score').notNull().default(0),
    correctCount: integer('correct_count').notNull().default(0),
    joinedAt: integer('joined_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.roomId, table.studentId] }),
    index('idx_game_room_players_score').on(table.roomId, table.score),
  ],
);

export const gameRoomAnswers = sqliteTable(
  'game_room_answers',
  {
    roomId: text('room_id')
      .notNull()
      .references(() => gameRooms.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    questionIndex: integer('question_index').notNull(),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'restrict' }),
    selectedOption: text('selected_option').notNull(),
    isCorrect: integer('is_correct', { mode: 'boolean' }).notNull(),
    pointsEarned: integer('points_earned').notNull().default(0),
    answeredAt: integer('answered_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [primaryKey({ columns: [table.roomId, table.studentId, table.questionIndex] })],
);

// 2.6b. Sổ tay câu sai & Dấu trang cá nhân học sinh

export const mistakeReviews = sqliteTable(
  'mistake_reviews',
  {
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    isResolved: integer('is_resolved', { mode: 'boolean' }).notNull().default(false),
    resolvedAt: integer('resolved_at', { mode: 'timestamp_ms' }),
    lastReviewedAt: integer('last_reviewed_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    retryCount: integer('retry_count').notNull().default(0),
    correctRetryCount: integer('correct_retry_count').notNull().default(0),
    lastRetryIsCorrect: integer('last_retry_is_correct', { mode: 'boolean' }),
    lastRetryValueJson: text('last_retry_value_json', { mode: 'json' }).$type<
      Record<string, unknown>
    >(),
  },
  (table) => [
    primaryKey({ columns: [table.studentId, table.questionId] }),
    index('idx_mistake_reviews_student_resolved').on(
      table.studentId,
      table.isResolved,
      table.lastReviewedAt,
    ),
  ],
);

export const studentBookmarks = sqliteTable(
  'student_bookmarks',
  {
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<BookmarkKind>().notNull(),
    resourceId: text('resource_id').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.studentId, table.kind, table.resourceId] }),
    index('idx_student_bookmarks_student_kind').on(table.studentId, table.kind, table.createdAt),
  ],
);

// 2.6c. Liên kết bài kiểm tra cuối bài học (3-5 câu luyện tập)

export const lessonQuizzes = sqliteTable(
  'lesson_quizzes',
  {
    lessonId: text('lesson_id')
      .primaryKey()
      .references(() => lessons.id, { onDelete: 'cascade' }),
    examId: text('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    instructorId: text('instructor_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_lesson_quizzes_exam').on(table.examId)],
);

// 2.6d. Nhật ký kết quả thí nghiệm ảo của học sinh (CHEMORA LAB)

export type LabSimulationId =
  | 'ph_scale'
  | 'indicator_colors'
  | 'neutralization'
  | 'atomic_structure'
  | 'chemical_bonding'
  | 'reaction_rate';

export const studentLabResults = sqliteTable(
  'student_lab_results',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    simulationId: text('simulation_id').$type<LabSimulationId>().notNull(),
    predictionText: text('prediction_text'),
    parametersJson: text('parameters_json', { mode: 'json' })
      .$type<Record<string, number | string | boolean>>()
      .notNull(),
    observationNote: text('observation_note'),
    checkPassed: integer('check_passed', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_student_lab_results_student_sim').on(
      table.studentId,
      table.simulationId,
      table.createdAt,
    ),
  ],
);

// 2.6e. Lớp học, Thành viên & Giao bài tập (Giáo viên <-> Học sinh)

export const classes = sqliteTable(
  'classes',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    instructorId: text('instructor_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    gradeId: integer('grade_id')
      .notNull()
      .references(() => grades.id),
    name: text('name').notNull(),
    description: text('description'),
    joinCode: text('join_code').notNull().unique(),
    isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index('idx_classes_instructor').on(table.instructorId, table.isArchived, table.createdAt),
  ],
);

export const classMembers = sqliteTable(
  'class_members',
  {
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    joinedAt: integer('joined_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.classId, table.studentId] }),
    index('idx_class_members_student').on(table.studentId, table.joinedAt),
  ],
);

export const classAssignments = sqliteTable(
  'class_assignments',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'cascade' }),
    instructorId: text('instructor_id')
      .notNull()
      .references(() => teachers.id, { onDelete: 'cascade' }),
    examId: text('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    instructions: text('instructions'),
    dueAt: integer('due_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_class_assignments_class').on(table.classId, table.createdAt)],
);

export const assignmentSubmissions = sqliteTable(
  'assignment_submissions',
  {
    assignmentId: text('assignment_id')
      .notNull()
      .references(() => classAssignments.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    attemptId: text('attempt_id').references(() => examAttempts.id, { onDelete: 'set null' }),
    teacherFeedback: text('teacher_feedback'),
    feedbackUpdatedAt: integer('feedback_updated_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.assignmentId, table.studentId] }),
    index('idx_assignment_submissions_attempt').on(table.attemptId),
  ],
);

// 2.6. Cấu hình & Nhật ký hệ thống (Owner)

export const siteSettings = sqliteTable('site_settings', {
  key: text('key').primaryKey(),
  valueJson: text('value_json', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  updatedBy: text('updated_by').references(() => teachers.id, { onDelete: 'set null' }),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const systemAuditLogs = sqliteTable(
  'system_audit_logs',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    actorId: text('actor_id').references(() => teachers.id, { onDelete: 'set null' }),
    actorUsername: text('actor_username'),
    action: text('action').notNull(),
    targetKind: text('target_kind').notNull(),
    targetId: text('target_id'),
    summary: text('summary').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [index('idx_system_audit_created').on(table.createdAt)],
);
