import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

// An address being verified before it books through an event's open link.
export const guestEmailCode = pgTable(
  "guest_email_code",
  {
    id: primaryId("gec"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    email: text("email").notNull(),
    codeHash: text("code_hash").notNull(),
    codeExpiresAt: timestamp("code_expires_at", {
      withTimezone: true,
    }).notNull(),
    failedAttempts: integer("failed_attempts").default(0).notNull(),
    // From the last code entered correctly. Asking for a newer one leaves it as it is.
    proofHash: text("proof_hash"),
    proofExpiresAt: timestamp("proof_expires_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    unique("guest_email_code_event_id_email_unique").on(
      table.eventId,
      table.email
    ),
    // Every guest link opened is looked up here too.
    index("guest_email_code_proof_hash_idx").on(table.proofHash),
  ]
);

export type GuestEmailCode = typeof guestEmailCode.$inferSelect;
export type NewGuestEmailCode = typeof guestEmailCode.$inferInsert;
