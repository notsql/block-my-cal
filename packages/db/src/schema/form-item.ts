import { FormItemKind } from "@bmc/models/form-item";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
} from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { event } from "./event";

export const formItemKind = pgEnum("form_item_kind", FormItemKind);

export const formItem = pgTable(
  "form_item",
  {
    id: primaryId("itm"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    kind: formItemKind("kind").notNull(),
    label: text("label").notNull(),
    description: text("description").default("").notNull(),
    options: jsonb("options").$type<string[]>().default([]).notNull(),
    // Whether guests can give an answer of their own; only for the choice kinds.
    allowOther: boolean("allow_other").default(false).notNull(),
    // A regex, only ever one that @bmc/models/answer-pattern accepts.
    pattern: text("pattern").default("").notNull(),
    // What guests see when their answer does not match; empty for the usual message.
    patternMessage: text("pattern_message").default("").notNull(),
    required: boolean("required").default(false).notNull(),
    // Orders the event's form; gaps are fine. A question belongs to the nearest section before it.
    position: integer("position").notNull(),
    ...timestamps,
  },
  (table) => [
    index("form_item_event_id_position_idx").on(table.eventId, table.position),
  ]
);

export type FormItemRow = typeof formItem.$inferSelect;
export type NewFormItemRow = typeof formItem.$inferInsert;
