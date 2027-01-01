import { sql } from "drizzle-orm";
import { check, pgTable, primaryKey, timestamp } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { guest } from "./guest";

// When a guest is free, as ranges that never overlap or touch.
export const guestAvailability = pgTable(
  "guest_availability",
  {
    guestId: foreignId("guest_id", () => guest.id, "cascade").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.guestId, table.startsAt] }),
    check(
      "guest_availability_range_check",
      sql`${table.endsAt} > ${table.startsAt}`
    ),
  ]
);

export type GuestAvailability = typeof guestAvailability.$inferSelect;
export type NewGuestAvailability = typeof guestAvailability.$inferInsert;
