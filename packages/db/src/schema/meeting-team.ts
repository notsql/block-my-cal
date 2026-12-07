import { defineRelationsPart } from "drizzle-orm";
import { index, pgTable, primaryKey } from "drizzle-orm/pg-core";

import { foreignId, timestamps } from "../lib/columns";

import { meeting } from "./meeting";
import { team } from "./team";

export const meetingTeam = pgTable(
  "meeting_team",
  {
    meetingId: foreignId("meeting_id", () => meeting.id, "cascade").notNull(),
    teamId: foreignId("team_id", () => team.id, "cascade").notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.meetingId, table.teamId] }),
    index("meeting_team_team_id_idx").on(table.teamId),
  ]
);

export type MeetingTeam = typeof meetingTeam.$inferSelect;
export type NewMeetingTeam = typeof meetingTeam.$inferInsert;

export const meetingTeamRelations = defineRelationsPart(
  { meetingTeam, meeting, team },
  (r) => ({
    meetingTeam: {
      meeting: r.one.meeting({
        from: r.meetingTeam.meetingId,
        to: r.meeting.id,
      }),
      team: r.one.team({ from: r.meetingTeam.teamId, to: r.team.id }),
    },
  })
);
