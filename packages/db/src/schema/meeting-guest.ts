import { defineRelationsPart } from "drizzle-orm";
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

export const meetingGuestRelations = defineRelationsPart(
  { meetingGuest, meeting, guest },
  (r) => ({
    meetingGuest: {
      meeting: r.one.meeting({
        from: r.meetingGuest.meetingId,
        to: r.meeting.id,
      }),
      guest: r.one.guest({ from: r.meetingGuest.guestId, to: r.guest.id }),
    },
  })
);
