import {
  EVENT_ACCESSES,
  EVENT_FORMATS,
  EVENT_MODES,
  EVENT_STATUSES,
} from "@bmc/models/event";
import { defineRelationsPart } from "drizzle-orm";
import {
  boolean,
  date,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { account } from "./auth";

export const eventMode = pgEnum("event_mode", EVENT_MODES);
export const eventFormat = pgEnum("event_format", EVENT_FORMATS);
export const eventAccess = pgEnum("event_access", EVENT_ACCESSES);
export const eventStatus = pgEnum("event_status", EVENT_STATUSES);

export const event = pgTable("event", {
  id: primaryId("evt"),
  name: text("name").notNull(),
  publicSlug: text("public_slug").notNull().unique(),
  slotMinutes: integer("slot_minutes").notNull(),
  mode: eventMode("mode").notNull(),
  format: eventFormat("format").notNull(),
  access: eventAccess("access").notNull(),
  groupCap: integer("group_cap").default(1).notNull(),
  requireRoom: boolean("require_room").default(false).notNull(),
  timeZone: text("time_zone").notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on"),
  bulkDeadline: timestamp("bulk_deadline", { withTimezone: true }),
  autoReassign: boolean("auto_reassign").default(false).notNull(),
  status: eventStatus("status").default("draft").notNull(),
  calendarAccountId: foreignId(
    "calendar_account_id",
    () => account.id,
    "set null"
  ),
  ...timestamps,
});

export type Event = typeof event.$inferSelect;
export type NewEvent = typeof event.$inferInsert;

export const eventRelations = defineRelationsPart({ event, account }, (r) => ({
  event: {
    calendarAccount: r.one.account({
      from: r.event.calendarAccountId,
      to: r.account.id,
    }),
  },
}));
