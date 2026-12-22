CREATE TABLE `attempt_answers` (
	`attempt_id` text NOT NULL,
	`question_id` text NOT NULL,
	`submitted_answer_json` text NOT NULL,
	`is_correct` integer,
	`earned_points` real DEFAULT 0 NOT NULL,
	PRIMARY KEY(`attempt_id`, `question_id`),
	FOREIGN KEY (`attempt_id`) REFERENCES `exam_attempts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `chapters` (
	`id` text PRIMARY KEY NOT NULL,
	`grade_id` integer NOT NULL,
	`order_index` integer NOT NULL,
	`symbol` text,
	`title` text NOT NULL,
	`slug` text NOT NULL,
	`description` text,
	`is_published` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chapters_slug_unique` ON `chapters` (`slug`);--> statement-breakpoint
CREATE TABLE `exam_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`exam_id` text NOT NULL,
	`student_name` text,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`score` real,
	`max_score` real NOT NULL,
	`correct_count` integer DEFAULT 0 NOT NULL,
	`started_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`submitted_at` integer,
	FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_attempts_exam_status` ON `exam_attempts` (`exam_id`,`status`,`submitted_at`);--> statement-breakpoint
CREATE TABLE `exam_questions` (
	`exam_id` text NOT NULL,
	`question_id` text NOT NULL,
	`order_index` integer NOT NULL,
	`points` real DEFAULT 0.25 NOT NULL,
	PRIMARY KEY(`exam_id`, `question_id`),
	FOREIGN KEY (`exam_id`) REFERENCES `exams`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `exams` (
	`id` text PRIMARY KEY NOT NULL,
	`grade_id` integer NOT NULL,
	`chapter_id` text,
	`category` text NOT NULL,
	`title` text NOT NULL,
	`duration_minutes` integer DEFAULT 45 NOT NULL,
	`total_points` real DEFAULT 10 NOT NULL,
	`shuffle_questions` integer DEFAULT true NOT NULL,
	`is_published` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `game_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`question_ids_json` text NOT NULL,
	`status` text DEFAULT 'in_progress' NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`started_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`mode` text NOT NULL,
	`title` text NOT NULL,
	`grade_id` integer,
	`chapter_id` text,
	`config_json` text NOT NULL,
	`is_published` integer DEFAULT true NOT NULL,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `grades` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`color_token` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `grades_slug_unique` ON `grades` (`slug`);--> statement-breakpoint
CREATE TABLE `lessons` (
	`id` text PRIMARY KEY NOT NULL,
	`chapter_id` text NOT NULL,
	`order_index` integer NOT NULL,
	`title` text NOT NULL,
	`slug` text NOT NULL,
	`summary` text,
	`content_md` text NOT NULL,
	`mindmap_url` text,
	`estimated_minutes` integer DEFAULT 15 NOT NULL,
	`is_published` integer DEFAULT false NOT NULL,
	`updated_by` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`updated_by`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `lessons_slug_unique` ON `lessons` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_lessons_chapter_pub` ON `lessons` (`chapter_id`,`is_published`,`order_index`);--> statement-breakpoint
CREATE INDEX `idx_lessons_title` ON `lessons` (`title`);--> statement-breakpoint
CREATE TABLE `questions` (
	`id` text PRIMARY KEY NOT NULL,
	`grade_id` integer NOT NULL,
	`chapter_id` text,
	`lesson_id` text,
	`type` text NOT NULL,
	`difficulty` text NOT NULL,
	`content_json` text NOT NULL,
	`answer_key_json` text NOT NULL,
	`explanation_md` text,
	`tags` text,
	`is_published` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_questions_filter` ON `questions` (`grade_id`,`chapter_id`,`type`,`difficulty`) WHERE "questions"."is_published" = 1;--> statement-breakpoint
CREATE TABLE `site_settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value_json` text NOT NULL,
	`updated_by` text,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`updated_by`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE TABLE `teacher_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`teacher_id` text NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`teacher_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_teacher_sessions_expires_at` ON `teacher_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `teachers` (
	`id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`password_hash` text NOT NULL,
	`full_name` text NOT NULL,
	`role` text DEFAULT 'teacher' NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `teachers_email_unique` ON `teachers` (`email`);--> statement-breakpoint
CREATE TABLE `videos` (
	`id` text PRIMARY KEY NOT NULL,
	`grade_id` integer NOT NULL,
	`chapter_id` text,
	`lesson_id` text,
	`title` text NOT NULL,
	`source_type` text NOT NULL,
	`source_url` text NOT NULL,
	`thumbnail_url` text,
	`duration_seconds` integer DEFAULT 0 NOT NULL,
	`is_published` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`lesson_id`) REFERENCES `lessons`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE VIRTUAL TABLE IF NOT EXISTS `lessons_fts` USING fts5(
	`title`,
	`summary`,
	`content_md`,
	content='lessons',
	content_rowid='rowid',
	tokenize='unicode61'
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `lessons_fts_ai` AFTER INSERT ON `lessons` BEGIN
	INSERT INTO `lessons_fts`(`rowid`, `title`, `summary`, `content_md`)
	VALUES (new.`rowid`, new.`title`, new.`summary`, new.`content_md`);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `lessons_fts_ad` AFTER DELETE ON `lessons` BEGIN
	INSERT INTO `lessons_fts`(`lessons_fts`, `rowid`, `title`, `summary`, `content_md`)
	VALUES ('delete', old.`rowid`, old.`title`, old.`summary`, old.`content_md`);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `lessons_fts_au` AFTER UPDATE ON `lessons` BEGIN
	INSERT INTO `lessons_fts`(`lessons_fts`, `rowid`, `title`, `summary`, `content_md`)
	VALUES ('delete', old.`rowid`, old.`title`, old.`summary`, old.`content_md`);
	INSERT INTO `lessons_fts`(`rowid`, `title`, `summary`, `content_md`)
	VALUES (new.`rowid`, new.`title`, new.`summary`, new.`content_md`);
END;
