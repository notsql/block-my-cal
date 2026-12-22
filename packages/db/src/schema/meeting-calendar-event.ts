import { pgTable, primaryKey, text } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { connectorKind } from "./event-connection";
import { meeting } from "./meeting";

// The event a calendar holds for a meeting, one per calendar, as a meeting can be on several.
export const meetingCalendarEvent = pgTable(
  "meeting_calendar_event",
  {
    meetingId: foreignId("meeting_id", () => meeting.id, "cascade").notNull(),
    kind: connectorKind("kind").notNull(),
    eventId: text("event_id").notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.meetingId, table.kind] })]
);

export type MeetingCalendarEvent = typeof meetingCalendarEvent.$inferSelect;
export type NewMeetingCalendarEvent = typeof meetingCalendarEvent.$inferInsert;
