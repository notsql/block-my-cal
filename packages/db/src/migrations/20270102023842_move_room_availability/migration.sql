-- Rooms' rows move to their own table, so member_availability is left with members' alone.
LOCK TABLE "member_availability" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
INSERT INTO "room_availability" ("id", "event_id", "room_id", "starts_at", "ends_at", "created_at", "updated_at")
SELECT "id", "event_id", "room_id", "starts_at", "ends_at", "created_at", "updated_at"
FROM "member_availability"
WHERE "room_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "member_availability" WHERE "room_id" IS NOT NULL;
