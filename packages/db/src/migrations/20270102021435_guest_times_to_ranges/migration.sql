-- Turns the starts guests chose before times were ranges into ranges, each start being one
-- interview long. Starts that overlap or touch become one range. The next migration drops the
-- old table.
LOCK TABLE "guest_slot_choice", "guest_availability" IN SHARE ROW EXCLUSIVE MODE;
--> statement-breakpoint
-- Where a guest has both, the starts are the newer: saving ranges deletes them.
DELETE FROM "guest_availability" WHERE "guest_id" IN (SELECT "guest_id" FROM "guest_slot_choice");
--> statement-breakpoint
INSERT INTO "guest_availability" ("guest_id", "starts_at", "ends_at")
SELECT "merged"."guest_id", lower("range"), upper("range")
FROM (
	SELECT "choice"."guest_id", range_agg(tstzrange("choice"."starts_at", "choice"."starts_at" + make_interval(mins => "event"."slot_minutes"))) AS "ranges"
	FROM "guest_slot_choice" AS "choice"
	JOIN "guest" ON "guest"."id" = "choice"."guest_id"
	JOIN "event" ON "event"."id" = "guest"."event_id"
	GROUP BY "choice"."guest_id"
) AS "merged", unnest("merged"."ranges") AS "range";
