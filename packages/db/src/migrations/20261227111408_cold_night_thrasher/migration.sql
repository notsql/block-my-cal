CREATE TABLE "guest_draft" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"answers" jsonb NOT NULL,
	"team_ids" text[] NOT NULL,
	"slot_starts" timestamp with time zone[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_draft_event_id_email_unique" UNIQUE("event_id","email")
);
--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "start_time" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "end_time" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "allow_changes" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "thank_you_message" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "form_item" ADD COLUMN "allow_other" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "guest_draft" ADD CONSTRAINT "guest_draft_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;