import {
  ChangeScope,
  EventAccess,
  EventFormat,
  EventMode,
  EventStatus,
} from "@bmc/models/event";
import { VideoProvider } from "@bmc/models/video";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { primaryId, timestamps } from "../lib/columns";

export const eventMode = pgEnum("event_mode", EventMode);
export const eventFormat = pgEnum("event_format", EventFormat);
export const eventAccess = pgEnum("event_access", EventAccess);
export const eventStatus = pgEnum("event_status", EventStatus);
export const changeScope = pgEnum("change_scope", ChangeScope);
export const videoProvider = pgEnum("video_provider", VideoProvider);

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
    // "HH:mm" in the event's zone: its working hours, the same on every day. Null for no limit
    // on that side.
    startTime: text("start_time"),
    endTime: text("end_time"),
    // When bookings close, in either mode; null for never.
    bulkDeadline: timestamp("bulk_deadline", { withTimezone: true }),
    // Whether guests who have booked can change their times after the deadline.
    allowLateChanges: boolean("allow_late_changes").default(false).notNull(),
    // The organiser's choice; guests also need a proven address to change a booking. An invited
    // guest's first answers are always taken.
    changeScope: changeScope("change_scope")
      .default(ChangeScope.TimesAndAnswers)
      .notNull(),
    video: videoProvider("video").default(VideoProvider.None).notNull(),
    // The organiser's own link, for custom video only.
    videoUrl: text("video_url"),
    autoReassign: boolean("auto_reassign").default(false).notNull(),
    // Who may book through the open link: addresses, or domains as "@example.com". Anyone when
    // empty; when not, addresses are verified whatever `verifyEmail` says.
    allowedEmails: text("allowed_emails").array().default([]).notNull(),
    verifyEmail: boolean("verify_email").default(false).notNull(),
    // What guests read before they start the form; empty for none.
    formMessage: text("form_message").default("").notNull(),
    // What guests read once they have booked; empty for none.
    thankYouMessage: text("thank_you_message").default("").notNull(),
    status: eventStatus("status").default(EventStatus.Draft).notNull(),
    ...timestamps,
  },
  (table) => [
    check("event_hosts_per_team_check", sql`${table.hostsPerTeam} >= 1`),
    check("event_max_teams_check", sql`${table.maxTeams} >= 1`),
  ]
);

export type Event = typeof event.$inferSelect;
export type NewEvent = typeof event.$inferInsert;
