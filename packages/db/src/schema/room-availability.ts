import { sql } from "drizzle-orm";
import { check, index, pgTable, timestamp } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";
import { room } from "./room";

// When a room is free, as ranges that never overlap or touch.
export const roomAvailability = pgTable(
  "room_availability",
  {
    id: primaryId("blk"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    roomId: foreignId("room_id", () => room.id, "cascade").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    index("room_availability_event_id_idx").on(table.eventId),
    index("room_availability_room_id_starts_at_idx").on(
      table.roomId,
      table.startsAt
    ),
    check(
      "room_availability_range_check",
      sql`${table.endsAt} > ${table.startsAt}`
    ),
  ]
);
