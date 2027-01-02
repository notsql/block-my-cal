import type { Session } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { relations } from "@bmc/db/relations";
import { account, session, user } from "@bmc/db/schema/auth";
import type { Event, NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { eventConnection } from "@bmc/db/schema/event-connection";
import type { EventMember, NewEventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import type { Guest, NewGuest } from "@bmc/db/schema/guest";
import { guest } from "@bmc/db/schema/guest";
import type { Job, NewJob } from "@bmc/db/schema/job";
import { job } from "@bmc/db/schema/job";
import type { Meeting, NewMeeting } from "@bmc/db/schema/meeting";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingCalendarEvent } from "@bmc/db/schema/meeting-calendar-event";
import { meetingGuest } from "@bmc/db/schema/meeting-guest";
import { meetingHost } from "@bmc/db/schema/meeting-host";
import { meetingTeam } from "@bmc/db/schema/meeting-team";
import { memberAvailability } from "@bmc/db/schema/member-availability";
import { memberTeam } from "@bmc/db/schema/member-team";
import type { Room } from "@bmc/db/schema/room";
import { room } from "@bmc/db/schema/room";
import { roomAvailability } from "@bmc/db/schema/room-availability";
import type { Team } from "@bmc/db/schema/team";
import { team } from "@bmc/db/schema/team";
import type { ConnectorKind, ConnectorSettings } from "@bmc/models/connector";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterEach } from "vitest";

import type { Context, RateLimiter } from "../../src/context";

export const WEB_URL = "https://bmc.test";

// Vitest runs from packages/api, so this resolves to the real migrations in packages/db.
const MIGRATIONS_FOLDER = "../db/src/migrations";

const createMigratedClient = async (): Promise<PGlite> => {
  const client = new PGlite();
  await migrate(drizzle({ client, relations }), {
    migrationsFolder: MIGRATIONS_FOLDER,
  });

  return client;
};

const createSnapshot = async (): Promise<File | Blob> => {
  const client = await createMigratedClient();
  const snapshot = await client.dumpDataDir("none");
  await client.close();

  return snapshot;
};

const createSharedClient = async (): Promise<{
  client: PGlite;
  truncateAll: string;
}> => {
  const client = await createMigratedClient();
  const { rows } = await client.query<{ tables: string }>(
    `select string_agg(format('%I.%I', schemaname, tablename), ', ') as tables
    from pg_tables where schemaname = 'public'`
  );
  const [found] = rows;
  if (!found) {
    throw new Error("Could not list the test database's tables");
  }

  return {
    client,
    truncateAll: `truncate ${found.tables} restart identity cascade`,
  };
};

let snapshot: ReturnType<typeof createSnapshot> | undefined;
let shared: ReturnType<typeof createSharedClient> | undefined;
const ownClients: PGlite[] = [];

// Each holds its whole database in memory until closed.
afterEach(async () => {
  await Promise.all(ownClients.splice(0).map((client) => client.close()));
});

// A database of the test's own, with its client, for a test that spies on the client or
// changes the schema: on the shared one, either would leak into the next test.
export const createTestDbWithClient = async (): Promise<{
  client: PGlite;
  db: Database;
}> => {
  snapshot ??= createSnapshot();
  const client = new PGlite({ loadDataDir: await snapshot });
  ownClients.push(client);
  await client.waitReady;

  return { client, db: drizzle({ client, relations }) };
};

// One database per test file, emptied on each call, as migrating one for every test is slow.
// A test that needs two databases at once wants createTestDbWithClient.
export const createTestDb = async (): Promise<Database> => {
  shared ??= createSharedClient();
  const { client, truncateAll } = await shared;
  await client.exec(truncateAll);

  return drizzle({ client, relations });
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

// A linked login, as Better Auth stores it: scopes comma-separated.
export const insertAccount = async (
  db: Database,
  values: {
    providerId: string;
    scope: string | null;
    user: TestUser;
    accessToken?: string;
    createdAt?: Date;
    idToken?: string;
    refreshToken?: string;
  }
): Promise<{ id: string }> => {
  const [row] = await db
    .insert(account)
    .values({
      id: newId("acc"),
      accountId: newId("acc"),
      providerId: values.providerId,
      scope: values.scope,
      accessToken: values.accessToken,
      createdAt: values.createdAt,
      idToken: values.idToken,
      refreshToken: values.refreshToken,
      userId: values.user.id,
    })
    .returning({ id: account.id });
  if (!row) {
    throw new Error("Could not create test account");
  }
  return row;
};

// An event's connection through a login, as if already linked.
export const insertConnection = async (
  db: Database,
  values: {
    accountId: string;
    eventId: string;
    kind: ConnectorKind;
    settings?: ConnectorSettings[ConnectorKind];
  }
): Promise<void> => {
  await db.insert(eventConnection).values(values);
};

// An unsigned JWT with these claims, as Google's ID token carries them.
export const idTokenWith = (claims: object): string => {
  const encode = (part: object) =>
    new TextEncoder()
      .encode(JSON.stringify(part))
      .toBase64({ alphabet: "base64url", omitPadding: true });

  return `${encode({ alg: "RS256" })}.${encode(claims)}.signature`;
};

const sessionFor = (testUser: TestUser): Session => {
  const now = new Date();
  return {
    user: {
      ...testUser,
      emailVerified: false,
      image: null,
      dateFormat: "dmy",
      timeFormat: "24h",
      weekStart: "monday",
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

const allowAll: RateLimiter = {
  limit: () => Promise.resolve({ success: true }),
};

// Refuses every call, recording the keys it was asked about.
export const refusing = (keys: string[]): RateLimiter => ({
  limit: ({ key }) => {
    keys.push(key);
    return Promise.resolve({ success: false });
  },
});

export const contextFor = (
  db: Database,
  testUser: TestUser | null,
  overrides: Partial<Context> = {}
): Context => ({
  db,
  session: testUser ? sessionFor(testUser) : null,
  webUrl: WEB_URL,
  microsoftClientId: "microsoft-client",
  clientIp: "203.0.113.7",
  submitLimits: { byIp: allowAll, byEmail: allowAll },
  slotLimits: { byIp: allowAll },
  inviteLimits: { byUser: allowAll },
  ...overrides,
});

// As contextFor, but with a session the database holds too, as after a real sign-in.
export const signInAs = async (
  db: Database,
  testUser: TestUser,
  createdAt = new Date()
): Promise<Context> => {
  const [found, [created]] = await Promise.all([
    db.query.user.findFirst({ where: { id: testUser.id } }),
    db
      .insert(session)
      .values({
        id: newId("ses"),
        token: newId("ses"),
        userId: testUser.id,
        createdAt,
        expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
      })
      .returning(),
  ]);

  if (!(found && created)) {
    throw new Error("Could not sign the test user in");
  }

  return contextFor(db, testUser, {
    session: { session: created, user: found },
  });
};

// Every row of every table, to show that a refused change left no trace.
export const everythingIn = async (
  client: PGlite
): Promise<Record<string, unknown[]>> => {
  const { rows: tables } = await client.query<{ name: string }>(
    "select table_name as name from information_schema.tables where table_schema = 'public' order by 1"
  );
  const contents = await Promise.all(
    tables.map(async ({ name }) => {
      const { rows } = await client.query(
        `select * from "${name}" as t order by t::text`
      );

      return [name, rows] as const;
    })
  );

  return Object.fromEntries(contents);
};

export const eventSettings = {
  name: "Committee interviews",
  slotMinutes: 30,
  mode: "immediate",
  format: "online",
  access: "open",
  groupCap: 1,
  hostsPerTeam: 1,
  maxTeams: null,
  requireRoom: false,
  timeZone: "Asia/Singapore",
  startsOn: "2027-01-11",
  endsOn: "2027-01-15",
  bulkDeadline: null,
  autoReassign: false,
  allowedEmails: [] as string[],
  verifyEmail: false,
  changeScope: "times_and_answers",
  allowLateChanges: false,
  startTime: null,
  endTime: null,
  thankYouMessage: "",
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
  const [row] = await db.insert(team).values({ eventId, name }).returning();

  if (!row) {
    throw new Error("Could not create test team");
  }

  return row;
};

export const insertRoom = async (
  db: Database,
  eventId: string,
  name: string
): Promise<Room> => {
  const [row] = await db.insert(room).values({ eventId, name }).returning();

  if (!row) {
    throw new Error("Could not create test room");
  }

  return row;
};

export const addToTeams = async (
  db: Database,
  memberId: string,
  teamIds: string[]
): Promise<void> => {
  await db
    .insert(memberTeam)
    .values(teamIds.map((teamId) => ({ memberId, teamId })));
};

export const insertBlock = async (
  db: Database,
  values: { endsAt: string; eventId: string; startsAt: string } & (
    | { memberId: string }
    | { roomId: string }
  )
): Promise<void> => {
  const block = {
    eventId: values.eventId,
    startsAt: new Date(values.startsAt),
    endsAt: new Date(values.endsAt),
  };

  if ("memberId" in values) {
    await db
      .insert(memberAvailability)
      .values({ ...block, memberId: values.memberId });
    return;
  }

  await db.insert(roomAvailability).values({ ...block, roomId: values.roomId });
};

export const insertGuest = async (
  db: Database,
  values: Pick<NewGuest, "eventId"> & Partial<NewGuest>
): Promise<Guest> => {
  const [row] = await db
    .insert(guest)
    .values({
      name: "Gina",
      email: "gina@example.com",
      tokenHash: newId("gst"),
      status: "submitted",
      ...values,
    })
    .returning();

  if (!row) {
    throw new Error("Could not create test guest");
  }

  return row;
};

export const insertJob = async (db: Database, values: NewJob): Promise<Job> => {
  const [row] = await db.insert(job).values(values).returning();

  if (!row) {
    throw new Error("Could not create test job");
  }

  return row;
};

export const findJob = async (
  db: Database,
  id: string
): Promise<Job | undefined> => await db.query.job.findFirst({ where: { id } });

// The event a meeting has on one calendar, or null while it is not on it.
export const calendarEventOf = async (
  db: Database,
  meetingId: string,
  kind: ConnectorKind
): Promise<string | null> => {
  const found = await db.query.meetingCalendarEvent.findFirst({
    where: { meetingId, kind },
    columns: { eventId: true },
  });

  return found?.eventId ?? null;
};

export const insertCalendarEvent = async (
  db: Database,
  values: { eventId: string; kind: ConnectorKind; meetingId: string }
): Promise<void> => {
  await db.insert(meetingCalendarEvent).values(values);
};

export const insertMeeting = async (
  db: Database,
  values: Pick<NewMeeting, "eventId"> &
    Partial<Omit<NewMeeting, "startsAt" | "endsAt">> & {
      endsAt: string;
      guestIds?: string[];
      hosts?: EventMember[];
      startsAt: string;
      teamIds?: string[];
    }
): Promise<Meeting> => {
  const {
    guestIds = [],
    hosts = [],
    teamIds = [],
    startsAt,
    endsAt,
    ...rest
  } = values;
  const [row] = await db
    .insert(meeting)
    .values({
      format: "online",
      teamSetKey: [...teamIds].sort().join(","),
      ...rest,
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
    })
    .returning();

  if (!row) {
    throw new Error("Could not create test meeting");
  }

  if (teamIds.length > 0) {
    await db
      .insert(meetingTeam)
      .values(teamIds.map((teamId) => ({ meetingId: row.id, teamId })));
  }

  if (hosts.length > 0) {
    await db.insert(meetingHost).values(
      hosts.map((host) => {
        if (!host.userId) {
          throw new Error("Test meeting hosts need a user");
        }

        return {
          meetingId: row.id,
          memberId: host.id,
          userId: host.userId,
          startsAt: row.startsAt,
          endsAt: row.endsAt,
        };
      })
    );
  }

  if (guestIds.length > 0) {
    await db
      .insert(meetingGuest)
      .values(guestIds.map((guestId) => ({ meetingId: row.id, guestId })));
  }

  return row;
};
