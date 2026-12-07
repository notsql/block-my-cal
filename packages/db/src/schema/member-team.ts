import { defineRelationsPart } from "drizzle-orm";
import { index, pgTable, primaryKey } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { eventMember } from "./event-member";
import { team } from "./team";

export const memberTeam = pgTable(
  "member_team",
  {
    memberId: foreignId("member_id", () => eventMember.id, "cascade").notNull(),
    teamId: foreignId("team_id", () => team.id, "cascade").notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.memberId, table.teamId] }),
    index("member_team_team_id_idx").on(table.teamId),
  ]
);

export type MemberTeam = typeof memberTeam.$inferSelect;
export type NewMemberTeam = typeof memberTeam.$inferInsert;

export const memberTeamRelations = defineRelationsPart(
  { memberTeam, eventMember, team },
  (r) => ({
    memberTeam: {
      member: r.one.eventMember({
        from: r.memberTeam.memberId,
        to: r.eventMember.id,
      }),
      team: r.one.team({ from: r.memberTeam.teamId, to: r.team.id }),
    },
  })
);
