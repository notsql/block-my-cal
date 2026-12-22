ALTER TYPE "job_kind" ADD VALUE 'outlook.upsert' BEFORE 'sheet.sync';--> statement-breakpoint
ALTER TYPE "job_kind" ADD VALUE 'outlook.cancel' BEFORE 'sheet.sync';--> statement-breakpoint
ALTER TYPE "connector_kind" ADD VALUE 'outlook-calendar';--> statement-breakpoint
ALTER TABLE "meeting" ADD COLUMN "outlook_event_id" text;--> statement-breakpoint
ALTER TABLE "meeting" ADD COLUMN "teams_url" text;