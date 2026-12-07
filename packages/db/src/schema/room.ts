import { defineRelationsPart } from "drizzle-orm";
import { pgTable, text, unique } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

export const room = pgTable(
  "room",
  {
    id: primaryId("room"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    name: text("name").notNull(),
    ...timestamps,
  },
  (table) => [unique("room_event_id_name_unique").on(table.eventId, table.name)]
);

export type Room = typeof room.$inferSelect;
export type NewRoom = typeof room.$inferInsert;

export const roomRelations = defineRelationsPart({ room, event }, (r) => ({
  room: {
    event: r.one.event({ from: r.room.eventId, to: r.event.id }),
  },
}));
