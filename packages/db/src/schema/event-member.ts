import { MEMBER_ROLES, MEMBER_STATUSES } from "@bmc/models/event-member";
import { defineRelationsPart } from "drizzle-orm";
import {
  boolean,
  index,
  pgEnum,
  pgTable,
  text,
  unique,
} from "drizzle-orm/pg-core";
import { foreignId, primaryId, timestamps } from "../lib/columns";
import { user } from "./auth";
import { event } from "./event";

export const memberRole = pgEnum("member_role", MEMBER_ROLES);
export const memberStatus = pgEnum("member_status", MEMBER_STATUSES);

export const eventMember = pgTable(
  "event_member",
  {
    id: primaryId("mbr"),
    eventId: foreignId("event_id", () => event.id, "cascade").notNull(),
    userId: foreignId("user_id", () => user.id, "cascade"),
    email: text("email").notNull(),
    role: memberRole("role").notNull(),
    allTeams: boolean("all_teams").default(false).notNull(),
    inviteTokenHash: text("invite_token_hash").unique(),
    status: memberStatus("status").default("invited").notNull(),
    ...timestamps,
  },
  (table) => [
    unique("event_member_event_id_email_unique").on(table.eventId, table.email),
    index("event_member_user_id_idx").on(table.userId),
  ]
);

export type EventMember = typeof eventMember.$inferSelect;
export type NewEventMember = typeof eventMember.$inferInsert;

export const eventMemberRelations = defineRelationsPart(
  { eventMember, event, user },
  (r) => ({
    eventMember: {
      event: r.one.event({ from: r.eventMember.eventId, to: r.event.id }),
      user: r.one.user({ from: r.eventMember.userId, to: r.user.id }),
    },
  })
);
