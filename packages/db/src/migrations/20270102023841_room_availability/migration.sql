CREATE TABLE "room_availability" (
	"id" text PRIMARY KEY,
	"event_id" text NOT NULL,
	"room_id" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_availability_range_check" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
CREATE INDEX "room_availability_event_id_idx" ON "room_availability" ("event_id");--> statement-breakpoint
CREATE INDEX "room_availability_room_id_starts_at_idx" ON "room_availability" ("room_id","starts_at");--> statement-breakpoint
ALTER TABLE "room_availability" ADD CONSTRAINT "room_availability_event_id_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "event"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "room_availability" ADD CONSTRAINT "room_availability_room_id_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "room"("id") ON DELETE CASCADE;