CREATE TYPE "form_item_kind" AS ENUM('section', 'short_text', 'long_text', 'single_choice', 'multi_choice', 'yes_no');--> statement-breakpoint
CREATE TABLE "form_item" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"kind" "form_item_kind" NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"options" jsonb DEFAULT '[]' NOT NULL,
	"required" boolean DEFAULT false NOT NULL,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guest_answer" (
	"guest_id" text,
	"item_id" text,
	"value" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_answer_pkey" PRIMARY KEY("guest_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "guest_email_code" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"email" text NOT NULL,
	"code_hash" text NOT NULL,
	"code_expires_at" timestamp with time zone NOT NULL,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"proof_hash" text,
	"proof_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_email_code_event_id_email_unique" UNIQUE("event_id","email")
);
--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "allowed_emails" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "verify_email" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "form_item_event_id_position_idx" ON "form_item" ("event_id","position");--> statement-breakpoint
CREATE INDEX "guest_answer_item_id_idx" ON "guest_answer" ("item_id");--> statement-breakpoint
ALTER TABLE "form_item" ADD CONSTRAINT "form_item_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "guest_answer" ADD CONSTRAINT "guest_answer_guest_id_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "guest_answer" ADD CONSTRAINT "guest_answer_item_id_form_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "form_item"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "guest_email_code" ADD CONSTRAINT "guest_email_code_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;