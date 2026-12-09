import type { Database } from "@bmc/db";
import type { Event, NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { eventMember } from "@bmc/db/schema/event-member";
import { EventStatus } from "@bmc/models/event";
import { MemberRole, MemberStatus } from "@bmc/models/event-member";
import { and, eq, inArray, sql } from "drizzle-orm";

import { moduleError } from "../lib/errors";

export type EventSettings = Pick<
  NewEvent,
  | "name"
  | "slotMinutes"
  | "mode"
  | "format"
  | "access"
  | "groupCap"
  | "hostsPerTeam"
  | "maxTeams"
  | "requireRoom"
  | "timeZone"
  | "startsOn"
  | "endsOn"
  | "bulkDeadline"
  | "autoReassign"
>;

export type PublicEvent = Pick<
  Event,
  | "name"
  | "publicSlug"
  | "slotMinutes"
  | "format"
  | "access"
  | "timeZone"
  | "startsOn"
  | "endsOn"
  | "status"
>;

const SLUG_ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
const SLUG_LENGTH = 10;
const PUBLIC_STATUSES: EventStatus[] = [EventStatus.Open, EventStatus.Closed];

const newPublicSlug = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(SLUG_LENGTH));

  return Array.from(bytes, (byte) => SLUG_ALPHABET[byte % 32]).join("");
};

export const eventNotFound = () =>
  moduleError("event", "NOT_FOUND", "Event not found");

export const createEvent = async (
  db: Database,
  creator: { id: string; email: string },
  settings: EventSettings
): Promise<Event> =>
  await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(event)
      .values({ ...settings, publicSlug: newPublicSlug() })
      .returning();

    if (!created) {
      throw new Error("Event insert returned no row");
    }

    await tx.insert(eventMember).values({
      eventId: created.id,
      userId: creator.id,
      email: creator.email,
      role: MemberRole.Organiser,
      status: MemberStatus.Active,
    });

    return created;
  });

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

// Serialises every write that must see a consistent event (membership, meetings) until the transaction ends.
export const lockEvent = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await db.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${eventId}, 0))`
  );
};

export const getEvent = async (
  db: Database,
  eventId: string
): Promise<Event> => {
  const found = await db.query.event.findFirst({ where: { id: eventId } });

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

export const updateEvent = async (
  db: Database,
  eventId: string,
  settings: EventSettings
): Promise<Event> => {
  const [updated] = await db
    .update(event)
    .set(settings)
    .where(eq(event.id, eventId))
    .returning();

  if (!updated) {
    throw eventNotFound();
  }

  return updated;
};

const moveStatus = async (
  db: Database,
  eventId: string,
  from: EventStatus[],
  to: EventStatus
): Promise<Event> => {
  const [moved] = await db
    .update(event)
    .set({ status: to })
    .where(and(eq(event.id, eventId), inArray(event.status, from)))
    .returning();

  if (moved) {
    return moved;
  }

  const current = await getEvent(db, eventId);
  throw moduleError(
    "event",
    "CONFLICT",
    `Cannot change an event from ${current.status} to ${to}`
  );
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

export const getPublicEvent = async (
  db: Database,
  slug: string
): Promise<PublicEvent> => {
  const found = await db.query.event.findFirst({
    where: { publicSlug: slug, status: { in: PUBLIC_STATUSES } },
    columns: {
      name: true,
      publicSlug: true,
      slotMinutes: true,
      format: true,
      access: true,
      timeZone: true,
      startsOn: true,
      endsOn: true,
      status: true,
    },
  });

  if (!found) {
    throw eventNotFound();
  }

  return found;
};
