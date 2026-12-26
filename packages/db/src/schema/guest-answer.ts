import type { AnswerValue } from "@bmc/models/form-item";
import { index, jsonb, pgTable, primaryKey } from "drizzle-orm/pg-core";
import { foreignId, timestamps } from "../lib/columns";
import { formItem } from "./form-item";
import { guest } from "./guest";

export const guestAnswer = pgTable(
  "guest_answer",
  {
    guestId: foreignId("guest_id", () => guest.id, "cascade").notNull(),
    itemId: foreignId("item_id", () => formItem.id, "cascade").notNull(),
    value: jsonb("value").$type<AnswerValue>().notNull(),
    ...timestamps,
  },
  (table) => [
    primaryKey({ columns: [table.guestId, table.itemId] }),
    index("guest_answer_item_id_idx").on(table.itemId),
  ]
);

export type GuestAnswerRow = typeof guestAnswer.$inferSelect;
export type NewGuestAnswerRow = typeof guestAnswer.$inferInsert;
