INSERT OR IGNORE INTO `grades` (`id`, `name`, `slug`, `color_token`) VALUES (10, 'Hóa học 10', 'hoa-10', 'grade-10'), (11, 'Hóa học 11', 'hoa-11', 'grade-11'), (12, 'Hóa học 12', 'hoa-12', 'grade-12');
--> statement-breakpoint
CREATE TABLE `materials` (
	`id` text PRIMARY KEY NOT NULL,
	`instructor_id` text NOT NULL,
	`kind` text NOT NULL,
	`grade_id` integer NOT NULL,
	`title` text NOT NULL,
	`summary` text,
	`body_md` text,
	`roadmap_steps_json` text,
	`pdf_filename` text,
	`pdf_size_bytes` integer,
	`is_published` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`instructor_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `idx_materials_instructor` ON `materials` (`instructor_id`,`grade_id`,`kind`);
--> statement-breakpoint
CREATE INDEX `idx_materials_published` ON `materials` (`is_published`,`grade_id`,`kind`);
--> statement-breakpoint
CREATE TABLE `material_files` (
	`material_id` text PRIMARY KEY NOT NULL,
	`mime_type` text DEFAULT 'application/pdf' NOT NULL,
	`content` blob NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`material_id`) REFERENCES `materials`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `game_rooms` (
	`id` text PRIMARY KEY NOT NULL,
	`join_code` text NOT NULL,
	`host_id` text NOT NULL,
	`source_exam_id` text,
	`title` text NOT NULL,
	`mode` text NOT NULL,
	`question_ids_json` text NOT NULL,
	`question_time_seconds` integer DEFAULT 20 NOT NULL,
	`status` text DEFAULT 'waiting' NOT NULL,
	`current_question_index` integer DEFAULT -1 NOT NULL,
	`question_started_at` integer,
	`question_deadline_at` integer,
	`started_at` integer,
	`finished_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`host_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_exam_id`) REFERENCES `exams`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_rooms_join_code_unique` ON `game_rooms` (`join_code`);
--> statement-breakpoint
CREATE INDEX `idx_game_rooms_host` ON `game_rooms` (`host_id`,`created_at`);
--> statement-breakpoint
CREATE TABLE `game_room_players` (
	`room_id` text NOT NULL,
	`student_id` text NOT NULL,
	`display_name` text NOT NULL,
	`score` integer DEFAULT 0 NOT NULL,
	`correct_count` integer DEFAULT 0 NOT NULL,
	`joined_at` integer NOT NULL,
	PRIMARY KEY(`room_id`, `student_id`),
	FOREIGN KEY (`room_id`) REFERENCES `game_rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_game_room_players_score` ON `game_room_players` (`room_id`,`score`);
--> statement-breakpoint
CREATE TABLE `game_room_answers` (
	`room_id` text NOT NULL,
	`student_id` text NOT NULL,
	`question_index` integer NOT NULL,
	`question_id` text NOT NULL,
	`selected_option` text NOT NULL,
	`is_correct` integer NOT NULL,
	`points_earned` integer DEFAULT 0 NOT NULL,
	`answered_at` integer NOT NULL,
	PRIMARY KEY(`room_id`, `student_id`, `question_index`),
	FOREIGN KEY (`room_id`) REFERENCES `game_rooms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE TABLE `system_audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`actor_id` text,
	`actor_username` text,
	`action` text NOT NULL,
	`target_kind` text NOT NULL,
	`target_id` text,
	`summary` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`actor_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_system_audit_created` ON `system_audit_logs` (`created_at`);
--> statement-breakpoint
ALTER TABLE `teachers` RENAME COLUMN `role` TO `legacy_role`;
--> statement-breakpoint
ALTER TABLE `teachers` ADD `role` text DEFAULT 'admin' NOT NULL CHECK (`role` IN ('owner', 'admin'));
--> statement-breakpoint
ALTER TABLE `teachers` ADD `pending_review` integer DEFAULT false NOT NULL;
--> statement-breakpoint
UPDATE `teachers`
SET
	`role` = CASE
		WHEN `legacy_role` IN ('super_admin', 'owner') THEN 'owner'
		ELSE 'admin'
	END,
	`is_active` = CASE
		WHEN `legacy_role` IN ('super_admin', 'owner', 'admin', 'teacher') THEN `is_active`
		ELSE 0
	END,
	`pending_review` = CASE
		WHEN `legacy_role` = 'editor' THEN 1
		ELSE 0
	END;
--> statement-breakpoint
DELETE FROM `teacher_sessions`;
--> statement-breakpoint
ALTER TABLE `teachers` DROP COLUMN `legacy_role`;
--> statement-breakpoint
ALTER TABLE `chapters` ADD `instructor_id` text REFERENCES `teachers`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX `idx_chapters_instructor` ON `chapters` (`instructor_id`,`grade_id`);
--> statement-breakpoint
ALTER TABLE `lessons` ADD `instructor_id` text REFERENCES `teachers`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX `idx_lessons_instructor` ON `lessons` (`instructor_id`,`chapter_id`);
--> statement-breakpoint
ALTER TABLE `questions` ADD `instructor_id` text REFERENCES `teachers`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX `idx_questions_instructor` ON `questions` (`instructor_id`);
--> statement-breakpoint
ALTER TABLE `exams` ADD `instructor_id` text REFERENCES `teachers`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX `idx_exams_instructor` ON `exams` (`instructor_id`,`is_published`);
--> statement-breakpoint
ALTER TABLE `exam_attempts` ADD `draft_answers_json` text;
--> statement-breakpoint
ALTER TABLE `exam_attempts` ADD `is_overtime` integer DEFAULT false NOT NULL;
