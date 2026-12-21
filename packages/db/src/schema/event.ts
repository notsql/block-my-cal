import {
  EventAccess,
  EventFormat,
  EventMode,
  EventStatus,
} from "@bmc/models/event";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { account } from "./auth";

export const eventMode = pgEnum("event_mode", EventMode);
export const eventFormat = pgEnum("event_format", EventFormat);
export const eventAccess = pgEnum("event_access", EventAccess);
export const eventStatus = pgEnum("event_status", EventStatus);

export const event = pgTable(
  "event",
  {
    id: primaryId("evt"),
    name: text("name").notNull(),
    publicSlug: text("public_slug").notNull().unique(),
    slotMinutes: integer("slot_minutes").notNull(),
    mode: eventMode("mode").notNull(),
    format: eventFormat("format").notNull(),
    access: eventAccess("access").notNull(),
    groupCap: integer("group_cap").default(1).notNull(),
    // Hosts each chosen team needs on a meeting; a host in several chosen teams counts for each.
    hostsPerTeam: integer("hosts_per_team").default(1).notNull(),
    // The most teams a guest can choose; null for no limit.
    maxTeams: integer("max_teams"),
    requireRoom: boolean("require_room").default(false).notNull(),
    timeZone: text("time_zone").notNull(),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
    bulkDeadline: timestamp("bulk_deadline", { withTimezone: true }),
    autoReassign: boolean("auto_reassign").default(false).notNull(),
    status: eventStatus("status").default(EventStatus.Draft).notNull(),
    calendarAccountId: foreignId(
      "calendar_account_id",
      () => account.id,
      "set null"
    ),
    // When Google last refused the linked calendar's access; null while it works.
    calendarBrokenAt: timestamp("calendar_broken_at", { withTimezone: true }),
    // The Google login whose Drive holds the event's sheet, kept in step one way.
    sheetAccountId: foreignId("sheet_account_id", () => account.id, "set null"),
    // Null until the first sync creates the sheet, when the organiser did not pick one.
    spreadsheetId: text("spreadsheet_id"),
    // The tab meetings are written to; an ID, so renaming the tab does not lose it.
    sheetTabId: integer("sheet_tab_id"),
    // When Google last refused the sheet; null while it works.
    sheetBrokenAt: timestamp("sheet_broken_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    check("event_hosts_per_team_check", sql`${table.hostsPerTeam} >= 1`),
    check("event_max_teams_check", sql`${table.maxTeams} >= 1`),
    index("event_calendar_account_id_idx").on(table.calendarAccountId),
    index("event_sheet_account_id_idx").on(table.sheetAccountId),
  ]
);

export type Event = typeof event.$inferSelect;
export type NewEvent = typeof event.$inferInsert;
