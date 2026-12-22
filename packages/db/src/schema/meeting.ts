import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import { sql } from "drizzle-orm";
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
import { event, videoProvider } from "./event";
import { room } from "./room";

export const meetingFormat = pgEnum("meeting_format", MeetingFormat);
export const meetingStatus = pgEnum("meeting_status", MeetingStatus);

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
    status: meetingStatus("status").default(MeetingStatus.Draft).notNull(),
    needsAttention: boolean("needs_attention").default(false).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    sentBy: foreignId("sent_by", () => user.id, "set null"),
    // Superseded by meeting_calendar_event; kept until the server that reads it is replaced.
    calendarEventId: text("calendar_event_id"),
    // The call made for this meeting, and the connected service that made it; null when Google
    // Calendar did, along with its event.
    meetUrl: text("meet_url"),
    videoProvider: videoProvider("video_provider"),
    ...timestamps,
  },
  (table) => [
    index("meeting_event_id_starts_at_idx").on(table.eventId, table.startsAt),
    index("meeting_room_id_starts_at_idx").on(table.roomId, table.startsAt),
    index("meeting_sent_by_idx").on(table.sentBy),
    check("meeting_range_check", sql`${table.endsAt} > ${table.startsAt}`),
  ]
);

export type Meeting = typeof meeting.$inferSelect;
export type NewMeeting = typeof meeting.$inferInsert;
