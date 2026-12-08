import type { Session } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { relations } from "@bmc/db/relations";
import { user } from "@bmc/db/schema/auth";
import type { Event, NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import type { EventMember, NewEventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import type { Team } from "@bmc/db/schema/team";
import { team } from "@bmc/db/schema/team";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import type { Context } from "../../src/context";

export const WEB_URL = "https://bmc.test";

// Vitest runs from packages/api, so this resolves to the real migrations in packages/db.
const MIGRATIONS_FOLDER = "../db/src/migrations";

export const createTestDb = async (): Promise<Database> => {
  const db = drizzle({ client: new PGlite(), relations });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db;
};

export interface TestUser {
  email: string;
  id: string;
  name: string;
}

export const createUser = async (
  db: Database,
  name: string
): Promise<TestUser> => {
  const [row] = await db
    .insert(user)
    .values({ id: newId("usr"), name, email: `${name}@example.com` })
    .returning();
  if (!row) {
    throw new Error(`Could not create test user "${name}"`);
  }
  return { id: row.id, name: row.name, email: row.email };
};

const sessionFor = (testUser: TestUser): Session => {
  const now = new Date();
  return {
    user: {
      ...testUser,
      emailVerified: false,
      image: null,
      createdAt: now,
      updatedAt: now,
    },
    session: {
      id: newId("ses"),
      userId: testUser.id,
      token: newId("ses"),
      expiresAt: new Date(now.getTime() + 60_000),
      ipAddress: null,
      userAgent: null,
      createdAt: now,
      updatedAt: now,
    },
  };
};

export const contextFor = (
  db: Database,
  testUser: TestUser | null
): Context => ({
  db,
  session: testUser ? sessionFor(testUser) : null,
  webUrl: WEB_URL,
});

export const eventSettings = {
  name: "Committee interviews",
  slotMinutes: 30,
  mode: "immediate",
  format: "online",
  access: "open",
  groupCap: 1,
  requireRoom: false,
  timeZone: "Asia/Singapore",
  startsOn: "2027-01-11",
  endsOn: "2027-01-15",
  bulkDeadline: null,
  autoReassign: false,
} as const;

export const insertEvent = async (
  db: Database,
  values: Partial<NewEvent> = {}
): Promise<Event> => {
  const [row] = await db
    .insert(event)
    .values({ ...eventSettings, publicSlug: newId("evt"), ...values })
    .returning();
  if (!row) {
    throw new Error("Could not create test event");
  }
  return row;
};

export const insertMember = async (
  db: Database,
  values: Pick<NewEventMember, "eventId" | "role" | "status"> & {
    user: TestUser;
  }
): Promise<EventMember> => {
  const { user: memberUser, ...rest } = values;
  const [row] = await db
    .insert(eventMember)
    .values({ ...rest, userId: memberUser.id, email: memberUser.email })
    .returning();
  if (!row) {
    throw new Error("Could not create test member");
  }
  return row;
};

export const insertTeam = async (
  db: Database,
  eventId: string,
  name: string
): Promise<Team> => {
  const [row] = await db
    .insert(team)
    .values({ eventId, name, panelMin: 1, panelMax: 2 })
    .returning();

  if (!row) {
    throw new Error("Could not create test team");
  }

  return row;
};
