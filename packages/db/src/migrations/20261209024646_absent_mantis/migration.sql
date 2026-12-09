ALTER TABLE "team" DROP CONSTRAINT "team_panel_min_check";--> statement-breakpoint
ALTER TABLE "team" DROP CONSTRAINT "team_panel_max_check";--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "hosts_per_team" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "max_teams" integer;--> statement-breakpoint
ALTER TABLE "team" DROP COLUMN "panel_min";--> statement-breakpoint
ALTER TABLE "team" DROP COLUMN "panel_max";--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_hosts_per_team_check" CHECK ("hosts_per_team" >= 1);--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_max_teams_check" CHECK ("max_teams" >= 1);