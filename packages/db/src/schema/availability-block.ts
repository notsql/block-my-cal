import { sql } from "drizzle-orm";
import { check, index, pgTable, timestamp } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";
import { eventMember } from "./event-member";
import { room } from "./room";

export const availabilityBlock = pgTable(
  "availability_block",
  {
    id: primaryId("blk"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    memberId: foreignId("member_id", () => eventMember.id, "cascade"),
    roomId: foreignId("room_id", () => room.id, "cascade"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    index("availability_block_event_id_idx").on(table.eventId),
    index("availability_block_member_id_starts_at_idx").on(
      table.memberId,
      table.startsAt
    ),
    index("availability_block_room_id_starts_at_idx").on(
      table.roomId,
      table.startsAt
    ),
    check(
      "availability_block_one_owner_check",
      sql`(${table.memberId} is null) <> (${table.roomId} is null)`
    ),
    check(
      "availability_block_range_check",
      sql`${table.endsAt} > ${table.startsAt}`
    ),
  ]
);

export type AvailabilityBlock = typeof availabilityBlock.$inferSelect;
export type NewAvailabilityBlock = typeof availabilityBlock.$inferInsert;
