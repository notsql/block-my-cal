import { index, pgTable, text, unique } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

export const team = pgTable(
  "team",
  {
    id: primaryId("team"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    name: text("name").notNull(),
    ...timestamps,
  },
  (table) => [
    index("team_event_id_idx").on(table.eventId),
    unique("team_event_id_name_unique").on(table.eventId, table.name),
  ]
);

export type Team = typeof team.$inferSelect;
export type NewTeam = typeof team.$inferInsert;
