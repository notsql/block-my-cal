import { sql } from "drizzle-orm";
import { check, index, pgTable, timestamp } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";
import { eventMember } from "./event-member";
import { room } from "./room";

// When a member or a room is free: each row belongs to one of them, never both.
export const memberAvailability = pgTable(
  "member_availability",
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
    index("member_availability_event_id_idx").on(table.eventId),
    index("member_availability_member_id_starts_at_idx").on(
      table.memberId,
      table.startsAt
    ),
    index("member_availability_room_id_starts_at_idx").on(
      table.roomId,
      table.startsAt
    ),
    check(
      "member_availability_one_owner_check",
      sql`(${table.memberId} is null) <> (${table.roomId} is null)`
    ),
    check(
      "member_availability_range_check",
      sql`${table.endsAt} > ${table.startsAt}`
    ),
  ]
);

export type MemberAvailability = typeof memberAvailability.$inferSelect;
export type NewMemberAvailability = typeof memberAvailability.$inferInsert;
