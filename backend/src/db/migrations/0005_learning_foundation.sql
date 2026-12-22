CREATE TABLE `mistake_reviews` (
	`student_id` text NOT NULL,
	`question_id` text NOT NULL,
	`is_resolved` integer DEFAULT false NOT NULL,
	`resolved_at` integer,
	`last_reviewed_at` integer NOT NULL,
	`retry_count` integer DEFAULT 0 NOT NULL,
	`correct_retry_count` integer DEFAULT 0 NOT NULL,
	`last_retry_is_correct` integer,
	`last_retry_value_json` text,
	PRIMARY KEY(`student_id`, `question_id`),
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_mistake_reviews_student_resolved` ON `mistake_reviews` (`student_id`,`is_resolved`,`last_reviewed_at`);--> statement-breakpoint
CREATE TABLE `question_bank_items` (
	`id` text PRIMARY KEY NOT NULL,
	`instructor_id` text NOT NULL,
	`grade_id` integer NOT NULL,
	`chapter_id` text,
	`topic` text NOT NULL,
	`type` text NOT NULL,
	`difficulty` text NOT NULL,
	`content_json` text NOT NULL,
	`answer_key_json` text NOT NULL,
	`explanation_md` text,
	`default_points` real DEFAULT 0.25 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`instructor_id`) REFERENCES `teachers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`grade_id`) REFERENCES `grades`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`chapter_id`) REFERENCES `chapters`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_question_bank_instructor_filter` ON `question_bank_items` (`instructor_id`,`grade_id`,`topic`,`type`,`difficulty`);--> statement-breakpoint
CREATE TABLE `student_bookmarks` (
	`student_id` text NOT NULL,
	`kind` text NOT NULL,
	`resource_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`student_id`, `kind`, `resource_id`),
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_student_bookmarks_student_kind` ON `student_bookmarks` (`student_id`,`kind`,`created_at`);--> statement-breakpoint
ALTER TABLE `questions` ADD `bank_item_id` text REFERENCES question_bank_items(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `idx_questions_bank_item` ON `questions` (`bank_item_id`);