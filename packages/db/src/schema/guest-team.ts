import { defineRelationsPart } from "drizzle-orm";
import { index, pgTable, primaryKey } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { guest } from "./guest";
import { team } from "./team";

export const guestTeam = pgTable(
  "guest_team",
  {
    guestId: foreignId("guest_id", () => guest.id, "cascade").notNull(),
    teamId: foreignId("team_id", () => team.id, "cascade").notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.guestId, table.teamId] }),
    index("guest_team_team_id_idx").on(table.teamId),
  ]
);

export type GuestTeam = typeof guestTeam.$inferSelect;
export type NewGuestTeam = typeof guestTeam.$inferInsert;

export const guestTeamRelations = defineRelationsPart(
  { guestTeam, guest, team },
  (r) => ({
    guestTeam: {
      guest: r.one.guest({ from: r.guestTeam.guestId, to: r.guest.id }),
      team: r.one.team({ from: r.guestTeam.teamId, to: r.team.id }),
    },
  })
);
