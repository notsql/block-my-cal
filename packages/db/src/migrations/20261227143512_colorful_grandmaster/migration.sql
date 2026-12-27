ALTER TYPE "guest_status" ADD VALUE 'draft' BEFORE 'invited';--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "start_time" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "end_time" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "allow_changes" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "thank_you_message" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "form_item" ADD COLUMN "allow_other" boolean DEFAULT false NOT NULL;