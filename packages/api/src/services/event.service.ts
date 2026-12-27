import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { Event } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { eventMember } from "@bmc/db/schema/event-member";
import type { NamedEvent } from "@bmc/models/account";
import type { ConnectorKind } from "@bmc/models/connector";
import type { EventSettings, PublicEvent } from "@bmc/models/event";
import {
  END_TIME_RULE,
  EventAccess,
  EventStatus,
  endsAfterItStarts,
} from "@bmc/models/event";
import { MemberRole, MemberStatus } from "@bmc/models/event-member";
import type { AnyColumn } from "drizzle-orm";
import { and, eq, inArray, sql } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import type { TimeRange } from "../lib/time";
import { zonedToInstant } from "../lib/time";
import type { EngineEvent } from "../scheduling/types";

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
  | "access"
  | "allowChanges"
  | "allowLateChanges"
  | "allowedEmails"
  | "bulkDeadline"
  | "id"
  | "maxTeams"
  | "mode"
  | "name"
  | "status"
  | "verifyEmail"
>;

export const bookableColumns = {
  id: true,
  name: true,
  access: true,
  mode: true,
  status: true,
  maxTeams: true,
  bulkDeadline: true,
  allowChanges: true,
  allowLateChanges: true,
  allowedEmails: true,
  verifyEmail: true,
} as const;

// An allowed list means nothing unless addresses are verified, so having one always asks for it.
export const requiresVerification = ({
  allowedEmails,
  verifyEmail,
}: Pick<Event, "allowedEmails" | "verifyEmail">): boolean =>
  verifyEmail || allowedEmails.length > 0;

// Whether guests really can change a booking: only when their address is proven, by an
// invitation sent to it or by a code.
export const guestsMayChange = (
  found: Pick<
    Event,
    "access" | "allowChanges" | "allowedEmails" | "verifyEmail"
  >
): boolean =>
  found.allowChanges &&
  (found.access === EventAccess.InviteOnly || requiresVerification(found));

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

// Drafts too, unlike findBookableEvent.
export const findEventBySlug = async (
  db: Database,
  slug: string
): Promise<BookableEvent | undefined> =>
  await db.query.event.findFirst({
    where: { publicSlug: slug },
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
      startsOn: true,
      startTime: true,
      endsOn: true,
      endTime: true,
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

// Settings arrive as typed; the deadline becomes an exact moment in the event's zone, and an
// end time means nothing without an end date. Those left out are undefined, which writes nothing.
const toColumns = (settings: EventSettings) => ({
  ...settings,
  endTime: settings.endsOn === null ? null : settings.endTime,
  bulkDeadline:
    settings.bulkDeadline === null
      ? null
      : zonedToInstant(settings.bulkDeadline, settings.timeZone),
});

// The creator becomes the event's first organiser in the same transaction. The member row is
// written here rather than through eventMember, which itself depends on this service.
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

// Without the messages, which can be long and are not for lists.
type ListedEvent = Omit<Event, "formMessage" | "thankYouMessage"> & {
  role: MemberRole;
};

export const listEventsForUser = async (
  db: Database,
  userId: string
): Promise<ListedEvent[]> => {
  const membership = { userId, status: MemberStatus.Active };
  const events = await db.query.event.findMany({
    where: { members: membership },
    columns: { formMessage: false, thankYouMessage: false },
    with: { members: { where: membership, columns: { role: true } } },
    orderBy: { createdAt: "desc", id: "desc" },
  });

  const listed: ListedEvent[] = [];
  for (const { members, ...found } of events) {
    const [member] = members;

    if (member) {
      listed.push({ ...found, role: member.role });
    }
  }

  return listed;
};

// Removed memberships too, as deleting the person changes those events' past meetings.
export const listMembershipEventIds = async (
  db: Database,
  userId: string
): Promise<string[]> => {
  const events = await db.query.event.findMany({
    where: { members: { userId } },
    columns: { id: true },
    orderBy: { id: "asc" },
  });

  return events.map(({ id }) => id);
};

export interface Membership {
  event: NamedEvent;
  memberId: string;
  // The longest-serving other active organiser, if there is one.
  otherOrganiserId: string | undefined;
  role: MemberRole;
}

// The person's active memberships, by event name.
export const listMemberships = async (
  db: Database,
  userId: string
): Promise<Membership[]> => {
  const events = await db.query.event.findMany({
    where: { members: { userId, status: MemberStatus.Active } },
    columns: { id: true, name: true },
    with: {
      members: {
        where: {
          status: MemberStatus.Active,
          OR: [{ userId }, { role: MemberRole.Organiser }],
        },
        columns: { id: true, role: true, userId: true },
        orderBy: { createdAt: "asc", id: "asc" },
      },
    },
    orderBy: { name: "asc", id: "asc" },
  });

  return events.flatMap(({ members, ...found }) => {
    const other = members.find((member) => member.userId !== userId);

    return members
      .filter((member) => member.userId === userId)
      .map(({ id, role }) => ({
        event: found,
        memberId: id,
        otherOrganiserId: other?.id,
        role,
      }));
  });
};

// Every event with a connection through one of the person's logins, by name, whether or not
// they are still on it.
export const listConnectedEvents = async (
  db: Database,
  userId: string
): Promise<
  (NamedEvent & {
    connections: { accountId: string; kind: ConnectorKind }[];
  })[]
> =>
  await db.query.event.findMany({
    where: { connections: { account: { userId } } },
    columns: { id: true, name: true },
    with: {
      connections: {
        where: { account: { userId } },
        columns: { accountId: true, kind: true },
        orderBy: { kind: "asc" },
      },
    },
    orderBy: { name: "asc", id: "asc" },
  });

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
    // The read is sent behind the lock on the same connection, so it runs once it is held.
    const [, current] = await Promise.all([
      lockEvent(tx, eventId),
      findEvent(tx, eventId),
    ]);

    if (!current) {
      throw eventNotFound();
    }

    const columns = toColumns(settings);
    const { startTime = current.startTime, endTime = current.endTime } =
      columns;

    // Times that were left out stay as stored, which the settings' own rules cannot see.
    if (!endsAfterItStarts({ ...columns, startTime, endTime })) {
      throw moduleError("event", "BAD_REQUEST", END_TIME_RULE);
    }

    const [updated] = await tx
      .update(event)
      .set(columns)
      .where(eq(event.id, eventId))
      .returning();

    if (!updated) {
      throw eventNotFound();
    }

    return updated;
  });

export const setFormMessage = async (
  db: Database,
  { eventId, message }: { eventId: string; message: string }
): Promise<Pick<Event, "formMessage">> => {
  const [saved] = await db
    .update(event)
    .set({ formMessage: message })
    .where(eq(event.id, eventId))
    .returning({ formMessage: event.formMessage });

  if (!saved) {
    throw eventNotFound();
  }

  return saved;
};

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

// Only active members count, whatever their role; a room's availability does not.
const hasMemberAvailability = async (
  db: Database,
  eventId: string
): Promise<boolean> => {
  const found = await db.query.event.findFirst({
    where: {
      id: eventId,
      members: { status: MemberStatus.Active, blocks: true },
    },
    columns: { id: true },
  });

  return found !== undefined;
};

export const openEvent = async (db: Database, eventId: string) =>
  await db.transaction(async (tx) => {
    // Moved first, as that takes the event lock; the refusal below undoes it.
    const opened = await moveStatus(
      tx,
      eventId,
      [EventStatus.Draft, EventStatus.Closed],
      EventStatus.Open
    );

    if (!(await hasMemberAvailability(tx, eventId))) {
      throw moduleError(
        "event",
        "BAD_REQUEST",
        "At least one person needs to set their availability before you can open bookings."
      );
    }

    return opened;
  });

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
    startTime: true,
    endsOn: true,
    endTime: true,
    bulkDeadline: true,
    allowLateChanges: true,
    formMessage: true,
    thankYouMessage: true,
    status: true,
  },
  extras: {
    // As requiresVerification, in SQL so that the allowed list is never read here.
    verifyEmail: (t: { allowedEmails: AnyColumn; verifyEmail: AnyColumn }) =>
      sql<boolean>`(${t.verifyEmail} or cardinality(${t.allowedEmails}) > 0)`,
    // As guestsMayChange.
    allowChanges: (t: {
      access: AnyColumn;
      allowChanges: AnyColumn;
      allowedEmails: AnyColumn;
      verifyEmail: AnyColumn;
    }) =>
      sql<boolean>`(${t.allowChanges} and (${t.access} = ${EventAccess.InviteOnly} or ${t.verifyEmail} or cardinality(${t.allowedEmails}) > 0))`,
  },
  with: {
    form: {
      columns: {
        id: true,
        kind: true,
        label: true,
        description: true,
        options: true,
        allowOther: true,
        pattern: true,
        patternMessage: true,
        required: true,
      },
      orderBy: { position: "asc", id: "asc" },
    },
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
