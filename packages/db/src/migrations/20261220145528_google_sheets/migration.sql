ALTER TYPE "job_kind" ADD VALUE 'sheet.sync';--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "sheet_account_id" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "spreadsheet_id" text;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "sheet_tab_id" integer;--> statement-breakpoint
ALTER TABLE "event" ADD COLUMN "sheet_broken_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "event_sheet_account_id_idx" ON "event" ("sheet_account_id");--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_sheet_account_id_account_id_fkey" FOREIGN KEY ("sheet_account_id") REFERENCES "account"("id") ON DELETE SET NULL;