import { MEETING_FORMATS, MEETING_STATUSES } from "@bmc/models/meeting";
import { defineRelationsPart, sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { user } from "./auth";
import { event } from "./event";
import { room } from "./room";

export const meetingFormat = pgEnum("meeting_format", MEETING_FORMATS);
export const meetingStatus = pgEnum("meeting_status", MEETING_STATUSES);

export const meeting = pgTable(
  "meeting",
  {
    id: primaryId("mtg"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    format: meetingFormat("format").notNull(),
    roomId: foreignId("room_id", () => room.id, "set null"),
    teamSetKey: text("team_set_key").notNull(),
    status: meetingStatus("status").default("draft").notNull(),
    needsAttention: boolean("needs_attention").default(false).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentBy: foreignId("sent_by", () => user.id, "set null"),
    calendarEventId: text("calendar_event_id"),
    meetUrl: text("meet_url"),
    ...timestamps,
  },
  (table) => [
    index("meeting_event_id_team_set_key_idx").on(
      table.eventId,
      table.teamSetKey
    ),
    index("meeting_room_id_starts_at_idx").on(table.roomId, table.startsAt),
    check("meeting_range_check", sql`${table.endsAt} > ${table.startsAt}`),
  ]
);

export type Meeting = typeof meeting.$inferSelect;
export type NewMeeting = typeof meeting.$inferInsert;

export const meetingRelations = defineRelationsPart(
  { meeting, event, room, user },
  (r) => ({
    meeting: {
      event: r.one.event({ from: r.meeting.eventId, to: r.event.id }),
      room: r.one.room({ from: r.meeting.roomId, to: r.room.id }),
      sender: r.one.user({ from: r.meeting.sentBy, to: r.user.id }),
    },
  })
);
