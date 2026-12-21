CREATE TYPE "connector_kind" AS ENUM('google-calendar', 'google-sheets');--> statement-breakpoint
CREATE TABLE "event_connection" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"kind" "connector_kind" NOT NULL,
	"account_id" text NOT NULL,
	"broken_at" timestamp with time zone,
	"settings" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "event_connection_event_id_kind_key" UNIQUE("event_id","kind")
);
--> statement-breakpoint
-- Moves each event's calendar and sheet links from its own columns onto event_connection.
-- The statements after it drop the old columns.
--
-- IDs are TypeIDs, as the app makes them: "con_" and a random UUID in lowercase Crockford
-- base32, 26 characters of 5 bits each over two zero bits and the UUID's 128.
INSERT INTO "event_connection" ("id", "event_id", "kind", "account_id", "broken_at", "settings")
SELECT
	'con_' || suffix."value",
	linked."event_id",
	linked."kind"::"connector_kind",
	linked."account_id",
	linked."broken_at",
	linked."settings"
FROM (
	SELECT
		"id" AS "event_id",
		'google-calendar' AS "kind",
		"calendar_account_id" AS "account_id",
		"calendar_broken_at" AS "broken_at",
		'{}'::jsonb AS "settings",
		decode(replace(gen_random_uuid()::text, '-', ''), 'hex') AS "uuid"
	FROM "event"
	WHERE "calendar_account_id" IS NOT NULL
	UNION ALL
	SELECT
		"id",
		'google-sheets',
		"sheet_account_id",
		"sheet_broken_at",
		jsonb_build_object('spreadsheetId', "spreadsheet_id", 'tabId', "sheet_tab_id"),
		decode(replace(gen_random_uuid()::text, '-', ''), 'hex')
	FROM "event"
	WHERE "sheet_account_id" IS NOT NULL
) AS linked
CROSS JOIN LATERAL (
	SELECT string_agg(
		substr('0123456789abcdefghjkmnpqrstvwxyz', 1 + digit."value", 1),
		'' ORDER BY position."i"
	) AS "value"
	FROM generate_series(0, 25) AS position("i")
	CROSS JOIN LATERAL (
		-- get_bit counts from each byte's lowest bit, so bit k from the left is 7 - k % 8.
		SELECT coalesce(sum(get_bit(linked."uuid", (k / 8) * 8 + 7 - k % 8) << (4 - j)), 0)::int AS "value"
		FROM generate_series(0, 4) AS j,
			LATERAL (SELECT 5 * position."i" - 2 + j AS k) AS bit
		WHERE k >= 0
	) AS digit
) AS suffix;--> statement-breakpoint
ALTER TABLE "event" DROP CONSTRAINT "event_calendar_account_id_account_id_fkey";--> statement-breakpoint
ALTER TABLE "event" DROP CONSTRAINT "event_sheet_account_id_account_id_fkey";--> statement-breakpoint
DROP INDEX "event_calendar_account_id_idx";--> statement-breakpoint
DROP INDEX "event_sheet_account_id_idx";--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "calendar_account_id";--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "calendar_broken_at";--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "sheet_account_id";--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "spreadsheet_id";--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "sheet_tab_id";--> statement-breakpoint
ALTER TABLE "event" DROP COLUMN "sheet_broken_at";--> statement-breakpoint
CREATE INDEX "event_connection_account_id_idx" ON "event_connection" ("account_id");--> statement-breakpoint
ALTER TABLE "event_connection" ADD CONSTRAINT "event_connection_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "event_connection" ADD CONSTRAINT "event_connection_account_id_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE;