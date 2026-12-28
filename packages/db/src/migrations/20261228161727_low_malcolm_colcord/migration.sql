CREATE TYPE "change_scope" AS ENUM('nothing', 'times_only', 'times_and_answers');--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "change_scope" "change_scope" DEFAULT 'times_and_answers'::"change_scope" NOT NULL;--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "allow_changes";