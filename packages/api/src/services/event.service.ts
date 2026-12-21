import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { Event } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { eventMember } from "@bmc/db/schema/event-member";
import type { EventSettings, PublicEvent } from "@bmc/models/event";
import { EventStatus } from "@bmc/models/event";
import { MemberRole, MemberStatus } from "@bmc/models/event-member";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import type { TimeRange } from "../lib/time";
import { zonedToInstant } from "../lib/time";
import type { EngineEvent } from "../scheduling/types";
import { findCalendarAccount, findSheetsAccount } from "./account.service";

const SLUG_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
const SLUG_LENGTH = 10;
const PUBLIC_STATUSES: EventStatus[] = [EventStatus.Open, EventStatus.Closed];

const newPublicSlug = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(SLUG_LENGTH));

  return Array.from(bytes, (byte) => SLUG_ALPHABET[byte % 32]).join("");
};

export const eventNotFound = () =>
  moduleError("event", "NOT_FOUND", "Event not found");

// What booking needs to know about an event.
export type BookableEvent = Pick<
  Event,
  "id" | "name" | "access" | "mode" | "status" | "maxTeams" | "bulkDeadline"
>;

export const bookableColumns = {
  id: true,
  name: true,
  access: true,
  mode: true,
  status: true,
  maxTeams: true,
  bulkDeadline: true,
} as const;

export const findEvent = async (
  db: Database,
  eventId: string
): Promise<Event | undefined> =>
  await db.query.event.findFirst({ where: { id: eventId } });

export const findEventName = async (
  db: Database,
  eventId: string
): Promise<{ name: string } | undefined> =>
  await db.query.event.findFirst({
    where: { id: eventId },
    columns: { name: true },
  });

export const findBookableEvent = async (
  db: Database,
  slug: string
): Promise<BookableEvent | undefined> =>
  await db.query.event.findFirst({
    where: { publicSlug: slug, status: { in: PUBLIC_STATUSES } },
    columns: bookableColumns,
  });

// The event's dates are whole days in its own time zone, which Postgres converts to instants;
// with no end date there is no upper limit. Undefined when there is no such event.
export const isWithinEventDates = async (
  db: Database,
  eventId: string,
  span: TimeRange
): Promise<boolean | undefined> => {
  const startsAt = span.startsAt.toISOString();
  const endsAt = span.endsAt.toISOString();
  const found = await db.query.event.findFirst({
    where: { id: eventId },
    columns: {},
    extras: {
      within: (t, { sql: raw }) =>
        raw<boolean>`(${t.startsOn}::timestamp at time zone ${t.timeZone}) <= ${startsAt}::timestamptz
          and (${t.endsOn} is null or ((${t.endsOn} + 1)::timestamp at time zone ${t.timeZone}) >= ${endsAt}::timestamptz)`,
    },
  });

  return found?.within;
};

export const findEngineEvent = async (
  db: Database,
  eventId: string
): Promise<EngineEvent | undefined> =>
  await db.query.event.findFirst({
    where: { id: eventId },
    columns: {
      slotMinutes: true,
      timeZone: true,
      format: true,
      groupCap: true,
      hostsPerTeam: true,
      requireRoom: true,
      autoReassign: true,
    },
  });

// Serialises every write that must see a consistent event (membership, meetings) until the transaction ends.
export const lockEvent = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${eventId}, 0))`
  );
};

// The creator becomes the event's first organiser in the same transaction. The member row is
// written here rather than through eventMember, which itself depends on this service.
// Settings arrive as typed; the deadline becomes an exact moment in the event's zone.
const toColumns = (settings: EventSettings) => ({
  ...settings,
  bulkDeadline:
    settings.bulkDeadline === null
      ? null
      : zonedToInstant(settings.bulkDeadline, settings.timeZone),
});

export const createEvent = async (
  db: Database,
  creator: { id: string; email: string },
  settings: EventSettings
): Promise<Event> => {
  // The ID is made here so both rows can be sent together.
  const eventId = newId("evt");

  return await db.transaction(async (tx) => {
    const [[created]] = await Promise.all([
      tx
        .insert(event)
        .values({
          ...toColumns(settings),
          id: eventId,
          publicSlug: newPublicSlug(),
        })
        .returning(),
      tx.insert(eventMember).values({
        eventId,
        userId: creator.id,
        email: creator.email,
        role: MemberRole.Organiser,
        status: MemberStatus.Active,
      }),
    ]);

    if (!created) {
      throw new Error("Event insert returned no row");
    }

    return created;
  });
};

export const listEventsForUser = async (
  db: Database,
  userId: string
): Promise<(Event & { role: MemberRole })[]> => {
  const membership = { userId, status: MemberStatus.Active };
  const events = await db.query.event.findMany({
    where: { members: membership },
    with: { members: { where: membership, columns: { role: true } } },
    orderBy: { createdAt: "desc", id: "desc" },
  });

  const listed: (Event & { role: MemberRole })[] = [];
  for (const { members, ...found } of events) {
    const [member] = members;

    if (member) {
      listed.push({ ...found, role: member.role });
    }
  }

  return listed;
};

export const getEvent = async (
  db: Database,
  eventId: string
): Promise<Event> => {
  const found = await findEvent(db, eventId);

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

export const updateEvent = async (
  db: Database,
  eventId: string,
  settings: EventSettings
): Promise<Event> =>
  await db.transaction(async (tx) => {
    // The update is sent behind the lock on the same connection, so it runs once it is held.
    const [, [updated]] = await Promise.all([
      lockEvent(tx, eventId),
      tx
        .update(event)
        .set(toColumns(settings))
        .where(eq(event.id, eventId))
        .returning(),
    ]);

    if (!updated) {
      throw eventNotFound();
    }

    return updated;
  });

const moveStatus = async (
  db: Database,
  eventId: string,
  from: EventStatus[],
  to: EventStatus
): Promise<Event> =>
  await db.transaction(async (tx) => {
    // The update is sent behind the lock on the same connection, so it runs once it is held.
    const [, [moved]] = await Promise.all([
      lockEvent(tx, eventId),
      tx
        .update(event)
        .set({ status: to })
        .where(and(eq(event.id, eventId), inArray(event.status, from)))
        .returning(),
    ]);

    if (moved) {
      return moved;
    }

    const current = await getEvent(tx, eventId);
    throw moduleError(
      "event",
      "CONFLICT",
      `Cannot change an event from ${current.status} to ${to}`
    );
  });

const setCalendarAccount = async (
  db: Database,
  eventId: string,
  calendarAccountId: string | null
): Promise<Event> => {
  const [updated] = await db
    .update(event)
    .set({ calendarAccountId, calendarBrokenAt: null })
    .where(eq(event.id, eventId))
    .returning();

  if (!updated) {
    throw eventNotFound();
  }

  return updated;
};

// Meetings go on the calendar of the organiser who links it, through their own Google login.
export const linkCalendar = async (
  db: Database,
  { eventId, userId }: { eventId: string; userId: string }
): Promise<Event> => {
  const found = await findCalendarAccount(db, userId);

  if (!found) {
    throw moduleError("event", "BAD_REQUEST", "Connect Google Calendar first");
  }

  return await setCalendarAccount(db, eventId, found.id);
};

export const unlinkCalendar = async (
  db: Database,
  eventId: string
): Promise<Event> => await setCalendarAccount(db, eventId, null);

// Marks every event on this calendar as refused by Google, or clears the mark with null.
export const setCalendarBroken = async (
  db: Database,
  accountId: string,
  brokenAt: Date | null
): Promise<void> => {
  const marked =
    brokenAt === null ? isNotNull(event.calendarBrokenAt) : undefined;

  await db
    .update(event)
    .set({ calendarBrokenAt: brokenAt })
    .where(and(eq(event.calendarAccountId, accountId), marked));
};

// Meetings go on a sheet in the Drive of the organiser who links it: the one they picked, or,
// with none, one the first sync creates. Linking the same sheet again keeps its tab.
export const linkSheet = async (
  db: Database,
  request: { eventId: string; spreadsheetId?: string; userId: string }
): Promise<Event> => {
  const [account, found] = await Promise.all([
    findSheetsAccount(db, request.userId),
    findEvent(db, request.eventId),
  ]);

  if (!found) {
    throw eventNotFound();
  }

  if (!account) {
    throw moduleError("event", "BAD_REQUEST", "Connect Google Sheets first");
  }

  const spreadsheetId = request.spreadsheetId ?? null;
  const sameSheet =
    spreadsheetId !== null && spreadsheetId === found.spreadsheetId;

  return await setSheet(db, request.eventId, {
    sheetAccountId: account.id,
    spreadsheetId,
    sheetTabId: sameSheet ? found.sheetTabId : null,
  });
};

// The sheet keeps what was written to it; bmc just stops writing.
export const unlinkSheet = async (
  db: Database,
  eventId: string
): Promise<Event> =>
  await setSheet(db, eventId, {
    sheetAccountId: null,
    spreadsheetId: null,
    sheetTabId: null,
  });

const setSheet = async (
  db: Database,
  eventId: string,
  sheet: Pick<Event, "sheetAccountId" | "spreadsheetId" | "sheetTabId">
): Promise<Event> => {
  const [updated] = await db
    .update(event)
    .set({ ...sheet, sheetBrokenAt: null })
    .where(eq(event.id, eventId))
    .returning();

  if (!updated) {
    throw eventNotFound();
  }

  return updated;
};

// Where the first sync put the meetings: the sheet it created, or its tab in a picked one.
export const setSheetTab = async (
  db: Database,
  eventId: string,
  tab: { sheetTabId: number; spreadsheetId: string }
): Promise<void> => {
  await db.update(event).set(tab).where(eq(event.id, eventId));
};

// Marks the event's sheet as refused by Google, or clears the mark with null.
export const setSheetBroken = async (
  db: Database,
  eventId: string,
  brokenAt: Date | null
): Promise<void> => {
  await db
    .update(event)
    .set({ sheetBrokenAt: brokenAt })
    .where(eq(event.id, eventId));
};

export const openEvent = async (db: Database, eventId: string) =>
  await moveStatus(
    db,
    eventId,
    [EventStatus.Draft, EventStatus.Closed],
    EventStatus.Open
  );

export const closeEvent = async (db: Database, eventId: string) =>
  await moveStatus(db, eventId, [EventStatus.Open], EventStatus.Closed);

export const deleteEvent = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await db.delete(event).where(eq(event.id, eventId));
};

// What a guest sees of an event, for a relational query's `with`; other services read it
// alongside their own rows to save a round trip.
export const publicEventQuery = {
  columns: {
    name: true,
    publicSlug: true,
    slotMinutes: true,
    mode: true,
    format: true,
    access: true,
    maxTeams: true,
    timeZone: true,
    startsOn: true,
    endsOn: true,
    bulkDeadline: true,
    status: true,
  },
  with: {
    teams: {
      columns: { id: true, name: true },
      orderBy: { name: "asc" },
    },
  },
} as const;

// Shared with guests once opened; a draft's link shows nothing of it.
export const isPublished = (status: EventStatus): boolean =>
  PUBLIC_STATUSES.includes(status);

export const getPublicEvent = async (
  db: Database,
  slug: string
): Promise<PublicEvent> => {
  const found = await db.query.event.findFirst({
    where: { publicSlug: slug },
    ...publicEventQuery,
  });

  if (!found) {
    throw eventNotFound();
  }

  // The link exists but has not been shared yet: say so, and show nothing of the event.
  if (!isPublished(found.status)) {
    throw moduleError("event", "FORBIDDEN", "This event isn't published yet");
  }

  return found;
};
