ALTER TABLE `students` ADD `username` text;--> statement-breakpoint
CREATE UNIQUE INDEX `students_username_unique` ON `students` (`username`);--> statement-breakpoint
ALTER TABLE `teachers` ADD `username` text;--> statement-breakpoint
CREATE UNIQUE INDEX `teachers_username_unique` ON `teachers` (`username`);