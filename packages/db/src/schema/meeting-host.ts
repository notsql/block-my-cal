import { defineRelationsPart } from "drizzle-orm";
import { index, pgTable, primaryKey, timestamp } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { user } from "./auth";
import { eventMember } from "./event-member";
import { meeting } from "./meeting";

export const meetingHost = pgTable(
  "meeting_host",
  {
    meetingId: foreignId("meeting_id", () => meeting.id, "cascade").notNull(),
    memberId: foreignId("member_id", () => eventMember.id, "cascade").notNull(),
    userId: foreignId("user_id", () => user.id, "cascade").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.meetingId, table.memberId] }),
    index("meeting_host_user_id_starts_at_idx").on(
      table.userId,
      table.startsAt
    ),
    index("meeting_host_member_id_idx").on(table.memberId),
  ]
);

export type MeetingHost = typeof meetingHost.$inferSelect;
export type NewMeetingHost = typeof meetingHost.$inferInsert;

export const meetingHostRelations = defineRelationsPart(
  { meetingHost, meeting, eventMember, user },
  (r) => ({
    meetingHost: {
      meeting: r.one.meeting({
        from: r.meetingHost.meetingId,
        to: r.meeting.id,
      }),
      member: r.one.eventMember({
        from: r.meetingHost.memberId,
        to: r.eventMember.id,
      }),
      user: r.one.user({ from: r.meetingHost.userId, to: r.user.id }),
    },
  })
);
