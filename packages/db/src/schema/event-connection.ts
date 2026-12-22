import type { ConnectorSettings } from "@bmc/models/connector";
import { ConnectorKind } from "@bmc/models/connector";
import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { foreignId, primaryId, timestamps } from "../lib/columns";
import { account } from "./auth";
import { event } from "./event";

export const connectorKind = pgEnum("connector_kind", ConnectorKind);

// One service an event hands its meetings to, run through one organiser's linked login.
// Unlinking deletes the row; the service keeps what was already written to it.
export const eventConnection = pgTable(
  "event_connection",
  {
    id: primaryId("con"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    kind: connectorKind("kind").notNull(),
    accountId: foreignId("account_id", () => account.id, "cascade").notNull(),
    // When the service last refused access; null while it works.
    brokenAt: timestamp("broken_at", { withTimezone: true }),
    // Checked against the connector's own schema in @bmc/models/connector.
    settings: jsonb("settings")
      .$type<ConnectorSettings[ConnectorKind]>()
      .default({})
      .notNull(),
    ...timestamps,
  },
  (table) => [
    unique("event_connection_event_id_kind_key").on(table.eventId, table.kind),
    index("event_connection_account_id_idx").on(table.accountId),
  ]
);

export type EventConnection = typeof eventConnection.$inferSelect;
export type NewEventConnection = typeof eventConnection.$inferInsert;
