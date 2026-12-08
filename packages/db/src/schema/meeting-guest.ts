import { index, pgTable, primaryKey, timestamp } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { guest } from "./guest";
import { meeting } from "./meeting";

export const meetingGuest = pgTable(
  "meeting_guest",
  {
    meetingId: foreignId("meeting_id", () => meeting.id, "cascade").notNull(),
    guestId: foreignId("guest_id", () => guest.id, "cascade").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.meetingId, table.guestId] }),
    index("meeting_guest_guest_id_idx").on(table.guestId),
  ]
);

export type MeetingGuest = typeof meetingGuest.$inferSelect;
export type NewMeetingGuest = typeof meetingGuest.$inferInsert;
