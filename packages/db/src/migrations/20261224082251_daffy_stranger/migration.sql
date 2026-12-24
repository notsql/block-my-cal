CREATE TYPE "date_format" AS ENUM('dmy', 'mdy', 'ymd');--> statement-breakpoint
CREATE TYPE "time_format" AS ENUM('24h', '12h');--> statement-breakpoint
CREATE TYPE "week_start" AS ENUM('monday', 'sunday');--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "date_format" "date_format" DEFAULT 'dmy'::"date_format" NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "time_format" "time_format" DEFAULT '24h'::"time_format" NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "week_start" "week_start" DEFAULT 'monday'::"week_start" NOT NULL;