DROP INDEX "availability_block_member_id_idx";--> statement-breakpoint
DROP INDEX "availability_block_room_id_idx";--> statement-breakpoint
DROP INDEX "meeting_event_id_team_set_key_idx";--> statement-breakpoint
DROP INDEX "team_event_id_idx";--> statement-breakpoint
CREATE INDEX "availability_block_member_id_starts_at_idx" ON "availability_block" ("member_id","starts_at");--> statement-breakpoint
CREATE INDEX "availability_block_room_id_starts_at_idx" ON "availability_block" ("room_id","starts_at");--> statement-breakpoint
CREATE INDEX "event_calendar_account_id_idx" ON "event" ("calendar_account_id");--> statement-breakpoint
CREATE INDEX "meeting_event_id_starts_at_idx" ON "meeting" ("event_id","starts_at");--> statement-breakpoint
CREATE INDEX "meeting_sent_by_idx" ON "meeting" ("sent_by");