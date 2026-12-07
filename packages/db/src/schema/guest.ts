import { GUEST_STATUSES } from "@bmc/models/guest";
import { defineRelationsPart } from "drizzle-orm";
import { pgEnum, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

export const guestStatus = pgEnum("guest_status", GUEST_STATUSES);

export const guest = pgTable(
  "guest",
  {
    id: primaryId("gst"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    status: guestStatus("status").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    unique("guest_event_id_email_unique").on(table.eventId, table.email),
  ]
);

export type Guest = typeof guest.$inferSelect;
export type NewGuest = typeof guest.$inferInsert;

export const guestRelations = defineRelationsPart({ guest, event }, (r) => ({
  guest: {
    event: r.one.event({ from: r.guest.eventId, to: r.event.id }),
  },
}));
