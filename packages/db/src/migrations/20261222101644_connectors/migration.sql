CREATE TYPE "video_provider" AS ENUM('google_meet', 'microsoft_teams', 'custom', 'none');--> statement-breakpoint
ALTER TYPE "job_kind" ADD VALUE 'outlook.upsert' BEFORE 'sheet.sync';--> statement-breakpoint
ALTER TYPE "job_kind" ADD VALUE 'outlook.cancel' BEFORE 'sheet.sync';--> statement-breakpoint
ALTER TYPE "job_kind" ADD VALUE 'video.create' BEFORE 'sheet.sync';--> statement-breakpoint
ALTER TYPE "connector_kind" ADD VALUE 'outlook-calendar';--> statement-breakpoint
ALTER TYPE "connector_kind" ADD VALUE 'google-meet';--> statement-breakpoint
ALTER TYPE "connector_kind" ADD VALUE 'microsoft-teams';--> statement-breakpoint
CREATE TABLE "meeting_calendar_event" (
	"meeting_id" text,
	"kind" "connector_kind",
	"event_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meeting_calendar_event_pkey" PRIMARY KEY("meeting_id","kind")
);
--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "video" "video_provider" DEFAULT 'none'::"video_provider" NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "video_url" text;--> statement-breakpoint
ALTER TABLE "meeting" ADD COLUMN "video_provider" "video_provider";--> statement-breakpoint
ALTER TABLE "meeting_calendar_event" ADD CONSTRAINT "meeting_calendar_event_meeting_id_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meeting"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Moves each meeting's Google event from its own column onto meeting_calendar_event. The
-- column stays until the server that reads it is replaced.
INSERT INTO "meeting_calendar_event" ("meeting_id", "kind", "event_id")
SELECT "id", 'google-calendar', "calendar_event_id"
FROM "meeting"
WHERE "calendar_event_id" IS NOT NULL;
