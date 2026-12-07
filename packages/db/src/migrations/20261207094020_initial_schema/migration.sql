CREATE TYPE "member_role" AS ENUM('organiser', 'host');--> statement-breakpoint
CREATE TYPE "member_status" AS ENUM('invited', 'active', 'removed');--> statement-breakpoint
CREATE TYPE "event_access" AS ENUM('open', 'invite_only');--> statement-breakpoint
CREATE TYPE "event_format" AS ENUM('online', 'in_person', 'hybrid');--> statement-breakpoint
CREATE TYPE "event_mode" AS ENUM('immediate', 'bulk');--> statement-breakpoint
CREATE TYPE "event_status" AS ENUM('draft', 'open', 'closed');--> statement-breakpoint
CREATE TYPE "guest_status" AS ENUM('invited', 'submitted', 'drafted', 'sent', 'accepted', 'unassigned', 'cancelled');--> statement-breakpoint
CREATE TYPE "job_kind" AS ENUM('email.send', 'calendar.upsert', 'calendar.cancel');--> statement-breakpoint
CREATE TYPE "job_status" AS ENUM('pending', 'running', 'done', 'failed');--> statement-breakpoint
CREATE TYPE "meeting_format" AS ENUM('online', 'in_person');--> statement-breakpoint
CREATE TYPE "meeting_status" AS ENUM('draft', 'sent', 'cancelled');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp,
	"refresh_token_expires_at" timestamp,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY,
	"expires_at" timestamp NOT NULL,
	"token" text NOT NULL UNIQUE,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "availability_block" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"member_id" text,
	"room_id" text,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "availability_block_one_owner_check" CHECK (("member_id" is null) <> ("room_id" is null)),
	CONSTRAINT "availability_block_range_check" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE TABLE "event_member" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"user_id" text,
	"email" text NOT NULL,
	"role" "member_role" NOT NULL,
	"all_teams" boolean DEFAULT false NOT NULL,
	"invite_token_hash" text UNIQUE,
	"status" "member_status" DEFAULT 'invited'::"member_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_member_event_id_email_unique" UNIQUE("event_id","email")
);
--> statement-breakpoint
CREATE TABLE "event" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"public_slug" text NOT NULL UNIQUE,
	"slot_minutes" integer NOT NULL,
	"mode" "event_mode" NOT NULL,
	"format" "event_format" NOT NULL,
	"access" "event_access" NOT NULL,
	"group_cap" integer DEFAULT 1 NOT NULL,
	"require_room" boolean DEFAULT false NOT NULL,
	"time_zone" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date,
	"bulk_deadline" timestamp with time zone,
	"auto_reassign" boolean DEFAULT false NOT NULL,
	"status" "event_status" DEFAULT 'draft'::"event_status" NOT NULL,
	"calendar_account_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guest_slot_choice" (
	"guest_id" text,
	"starts_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_slot_choice_pkey" PRIMARY KEY("guest_id","starts_at")
);
--> statement-breakpoint
CREATE TABLE "guest_team" (
	"guest_id" text,
	"team_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_team_pkey" PRIMARY KEY("guest_id","team_id")
);
--> statement-breakpoint
CREATE TABLE "guest" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"token_hash" text NOT NULL UNIQUE,
	"status" "guest_status" NOT NULL,
	"submitted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_event_id_email_unique" UNIQUE("event_id","email")
);
--> statement-breakpoint
CREATE TABLE "job" (
	"id" text PRIMARY KEY,
	"kind" "job_kind" NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "job_status" DEFAULT 'pending'::"job_status" NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"run_after" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meeting_guest" (
	"meeting_id" text,
	"guest_id" text,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meeting_guest_pkey" PRIMARY KEY("meeting_id","guest_id")
);
--> statement-breakpoint
CREATE TABLE "meeting_host" (
	"meeting_id" text,
	"member_id" text,
	"user_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meeting_host_pkey" PRIMARY KEY("meeting_id","member_id")
);
--> statement-breakpoint
CREATE TABLE "meeting_team" (
	"meeting_id" text,
	"team_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meeting_team_pkey" PRIMARY KEY("meeting_id","team_id")
);
--> statement-breakpoint
CREATE TABLE "meeting" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"format" "meeting_format" NOT NULL,
	"room_id" text,
	"team_set_key" text NOT NULL,
	"status" "meeting_status" DEFAULT 'draft'::"meeting_status" NOT NULL,
	"needs_attention" boolean DEFAULT false NOT NULL,
	"sent_at" timestamp with time zone,
	"sent_by" text,
	"calendar_event_id" text,
	"meet_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "meeting_range_check" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE TABLE "member_team" (
	"member_id" text,
	"team_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "member_team_pkey" PRIMARY KEY("member_id","team_id")
);
--> statement-breakpoint
CREATE TABLE "room" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_event_id_name_unique" UNIQUE("event_id","name")
);
--> statement-breakpoint
CREATE TABLE "team" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"name" text NOT NULL,
	"panel_min" integer DEFAULT 1 NOT NULL,
	"panel_max" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_panel_min_check" CHECK ("panel_min" >= 1),
	CONSTRAINT "team_panel_max_check" CHECK ("panel_max" >= "panel_min")
);
--> statement-breakpoint
CREATE INDEX "account_userId_idx" ON "account" ("user_id");--> statement-breakpoint
CREATE INDEX "session_userId_idx" ON "session" ("user_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" ("identifier");--> statement-breakpoint
CREATE INDEX "availability_block_event_id_idx" ON "availability_block" ("event_id");--> statement-breakpoint
CREATE INDEX "availability_block_member_id_idx" ON "availability_block" ("member_id");--> statement-breakpoint
CREATE INDEX "availability_block_room_id_idx" ON "availability_block" ("room_id");--> statement-breakpoint
CREATE INDEX "event_member_user_id_idx" ON "event_member" ("user_id");--> statement-breakpoint
CREATE INDEX "guest_team_team_id_idx" ON "guest_team" ("team_id");--> statement-breakpoint
CREATE INDEX "job_status_run_after_idx" ON "job" ("status","run_after");--> statement-breakpoint
CREATE INDEX "meeting_guest_guest_id_idx" ON "meeting_guest" ("guest_id");--> statement-breakpoint
CREATE INDEX "meeting_host_user_id_starts_at_idx" ON "meeting_host" ("user_id","starts_at");--> statement-breakpoint
CREATE INDEX "meeting_host_member_id_idx" ON "meeting_host" ("member_id");--> statement-breakpoint
CREATE INDEX "meeting_team_team_id_idx" ON "meeting_team" ("team_id");--> statement-breakpoint
CREATE INDEX "meeting_event_id_team_set_key_idx" ON "meeting" ("event_id","team_set_key");--> statement-breakpoint
CREATE INDEX "meeting_room_id_starts_at_idx" ON "meeting" ("room_id","starts_at");--> statement-breakpoint
CREATE INDEX "member_team_team_id_idx" ON "member_team" ("team_id");--> statement-breakpoint
CREATE INDEX "team_event_id_idx" ON "team" ("event_id");--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "availability_block" ADD CONSTRAINT "availability_block_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "availability_block" ADD CONSTRAINT "availability_block_member_id_event_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "event_member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "availability_block" ADD CONSTRAINT "availability_block_room_id_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "event_member" ADD CONSTRAINT "event_member_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "event_member" ADD CONSTRAINT "event_member_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_calendar_account_id_account_id_fkey" FOREIGN KEY ("calendar_account_id") REFERENCES "account"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "guest_slot_choice" ADD CONSTRAINT "guest_slot_choice_guest_id_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "guest_team" ADD CONSTRAINT "guest_team_guest_id_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "guest_team" ADD CONSTRAINT "guest_team_team_id_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "team"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "guest" ADD CONSTRAINT "guest_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_guest" ADD CONSTRAINT "meeting_guest_meeting_id_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meeting"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_guest" ADD CONSTRAINT "meeting_guest_guest_id_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guest"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_host" ADD CONSTRAINT "meeting_host_meeting_id_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meeting"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_host" ADD CONSTRAINT "meeting_host_member_id_event_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "event_member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_host" ADD CONSTRAINT "meeting_host_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_team" ADD CONSTRAINT "meeting_team_meeting_id_meeting_id_fkey" FOREIGN KEY ("meeting_id") REFERENCES "meeting"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting_team" ADD CONSTRAINT "meeting_team_team_id_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "team"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting" ADD CONSTRAINT "meeting_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "meeting" ADD CONSTRAINT "meeting_room_id_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "meeting" ADD CONSTRAINT "meeting_sent_by_user_id_fkey" FOREIGN KEY ("sent_by") REFERENCES "user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "member_team" ADD CONSTRAINT "member_team_member_id_event_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "event_member"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "member_team" ADD CONSTRAINT "member_team_team_id_team_id_fkey" FOREIGN KEY ("team_id") REFERENCES "team"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "room" ADD CONSTRAINT "room_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "team" ADD CONSTRAINT "team_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;