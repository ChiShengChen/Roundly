CREATE TABLE `teams` (
	`id` text PRIMARY KEY NOT NULL,
	`admin` text NOT NULL,
	`state` text NOT NULL,
	`presence` text DEFAULT '{}' NOT NULL,
	`version` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `rooms` ADD `team_id` text;--> statement-breakpoint
CREATE INDEX `rooms_team` ON `rooms` (`team_id`);