CREATE TABLE `student_lab_results` (
	`id` text PRIMARY KEY NOT NULL,
	`student_id` text NOT NULL,
	`simulation_id` text NOT NULL,
	`prediction_text` text,
	`parameters_json` text NOT NULL,
	`observation_note` text,
	`check_passed` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_student_lab_results_student_sim` ON `student_lab_results` (`student_id`,`simulation_id`,`created_at`);