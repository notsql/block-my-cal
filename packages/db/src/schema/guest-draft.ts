import type { FormAnswer } from "@bmc/models/form-item";
import { jsonb, pgTable, text, timestamp, unique } from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

// What somebody has filled in but not booked. It holds no slot and is not a guest, and its
// teams, questions and times may since have gone.
export const guestDraft = pgTable(
  "guest_draft",
  {
    id: primaryId("gdr"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    email: text("email").notNull(),
    name: text("name").notNull(),
    answers: jsonb("answers").$type<FormAnswer[]>().notNull(),
    teamIds: text("team_ids").array().notNull(),
    slotStarts: timestamp("slot_starts", { withTimezone: true })
      .array()
      .notNull(),
    ...timestamps,
  },
  (table) => [
    unique("guest_draft_event_id_email_unique").on(table.eventId, table.email),
  ]
);

export type GuestDraftRow = typeof guestDraft.$inferSelect;
export type NewGuestDraftRow = typeof guestDraft.$inferInsert;
