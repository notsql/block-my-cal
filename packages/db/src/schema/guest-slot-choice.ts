import { defineRelationsPart } from "drizzle-orm";
import { pgTable, primaryKey, timestamp } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { guest } from "./guest";

export const guestSlotChoice = pgTable(
  "guest_slot_choice",
  {
    guestId: foreignId("guest_id", () => guest.id, "cascade").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [primaryKey({ columns: [table.guestId, table.startsAt] })]
);

export type GuestSlotChoice = typeof guestSlotChoice.$inferSelect;
export type NewGuestSlotChoice = typeof guestSlotChoice.$inferInsert;

export const guestSlotChoiceRelations = defineRelationsPart(
  { guestSlotChoice, guest },
  (r) => ({
    guestSlotChoice: {
      guest: r.one.guest({ from: r.guestSlotChoice.guestId, to: r.guest.id }),
    },
  })
);
