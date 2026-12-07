import { defineRelationsPart, sql } from "drizzle-orm";
import { check, index, integer, pgTable, text } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

export const team = pgTable(
  "team",
  {
    id: primaryId("team"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    name: text("name").notNull(),
    panelMin: integer("panel_min").default(1).notNull(),
    panelMax: integer("panel_max").default(1).notNull(),
    ...timestamps,
  },
  (table) => [
    index("team_event_id_idx").on(table.eventId),
    check("team_panel_min_check", sql`${table.panelMin} >= 1`),
    check("team_panel_max_check", sql`${table.panelMax} >= ${table.panelMin}`),
  ]
);

export type Team = typeof team.$inferSelect;
export type NewTeam = typeof team.$inferInsert;

export const teamRelations = defineRelationsPart({ team, event }, (r) => ({
  team: {
    event: r.one.event({ from: r.team.eventId, to: r.event.id }),
  },
}));
