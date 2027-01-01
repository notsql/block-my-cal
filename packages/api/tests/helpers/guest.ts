import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { guestSlotChoice } from "@bmc/db/schema/guest-slot-choice";
import type { Booking } from "@bmc/models/guest";
import { sql } from "drizzle-orm";
import { expect } from "vitest";
import { findGuestByToken } from "../../src/services/guest.service";
import { submitBooking } from "../../src/services/guest-booking.service";
import type { TestUser } from "./db";
import {
  addToTeams,
  createUser,
  insertBlock,
  insertEvent,
  insertMember,
  insertTeam,
  WEB_URL,
} from "./db";

export const DAY = "2027-01-11";
// The event runs in Singapore; 01:00Z is 09:00 there.
export const NOW = new Date("2027-01-10T00:00:00Z");

// Before NOW, so a host free only on this day has no time left to offer.
export const PAST_DAY = "2027-01-05";

export const TOKEN_IN_LINK = /\/g\/(?<token>[\w-]+)/u;

export const slot = (time: string, day = DAY): Date =>
  new Date(`${day}T${time}:00Z`);

// The time from one of these to the other.
export const span = (from: string, to: string, day = DAY) => ({
  startsAt: slot(from, day),
  endsAt: slot(to, day),
});

// Gives a guest these times in place of any they have. In SQL, so that only the tests using it
// need the table.
export const setTimes = async (
  db: Database,
  guestId: string,
  times: { endsAt: Date; startsAt: Date }[]
): Promise<void> => {
  await db.execute(
    sql`delete from guest_slot_choice where guest_id = ${guestId}`
  );
  await db.execute(
    sql`delete from guest_availability where guest_id = ${guestId}`
  );

  for (const { startsAt, endsAt } of times) {
    // biome-ignore lint/performance/noAwaitInLoops: one row after another.
    await db.execute(
      sql`insert into guest_availability (guest_id, starts_at, ends_at) values (${guestId}, ${startsAt.toISOString()}, ${endsAt.toISOString()})`
    );
  }
};

// The times of a guest who chose before times were ranges: only the start of each.
export const insertOldTimes = async (
  db: Database,
  guestId: string,
  starts: Date[]
): Promise<void> => {
  await db
    .insert(guestSlotChoice)
    .values(starts.map((startsAt) => ({ guestId, startsAt })));
};

export const DEADLINE_PASSED = {
  code: "BAD_REQUEST",
  message: expect.stringContaining("The deadline for choices has passed"),
};

// Asks every event for verified addresses, without which an open event's guests cannot change
// a booking. For after they have booked, so that booking itself needs no code.
export const requireVerifiedEmails = async (db: Database): Promise<void> => {
  await db.execute(sql`update event set verify_email = true`);
};

// Sets whether guests who have booked can change their times after the deadline, on every
// event. In SQL, so that a missing column fails the test rather than being left out. It only
// matters where guests can change a booking at all, so allowing it verifies addresses too.
export const setLateChanges = async (
  db: Database,
  allowed: boolean
): Promise<void> => {
  await db.execute(sql`update event set allow_late_changes = ${allowed}`);

  if (allowed) {
    await requireVerifiedEmails(db);
  }
};

// Sets what guests can change, on every event.
export const setChangeScope = async (
  db: Database,
  scope: "nothing" | "times_and_answers" | "times_only"
): Promise<void> => {
  await db.execute(sql`update event set change_scope = ${scope}`);
};

export interface BookableEvent {
  alice: TestUser;
  eventId: string;
  host: EventMember;
  slug: string;
  techId: string;
}

// An open event with one team, Tech, whose only host, the organiser Alice, is free from
// 01:00Z to 03:00Z on the day.
export const setUpBookableEvent = async (
  db: Database,
  values: Partial<NewEvent> = {},
  day = DAY
): Promise<BookableEvent> => {
  const alice = await createUser(db, "alice");
  const created = await insertEvent(db, { status: "open", ...values });
  const techId = (await insertTeam(db, created.id, "Tech")).id;
  const host = await insertMember(db, {
    eventId: created.id,
    user: alice,
    role: "organiser",
    status: "active",
  });
  await addToTeams(db, host.id, [techId]);
  await insertBlock(db, {
    eventId: created.id,
    memberId: host.id,
    startsAt: `${day}T01:00:00Z`,
    endsAt: `${day}T03:00:00Z`,
  });

  return { alice, eventId: created.id, slug: created.publicSlug, techId, host };
};

export const submitAs = async (
  db: Database,
  booking: {
    email: string;
    slotStarts: Date[];
    slug: string;
    teamIds: string[];
  }
): Promise<Booking> =>
  await submitBooking(db, {
    ...booking,
    name: "Gina",
    now: NOW,
    webUrl: WEB_URL,
  });

interface EmailPayload {
  guestId?: string;
  html: string;
  memberId?: string;
  replyTo?: string;
  replyToId?: string;
  subject: string;
  text: string;
  to?: string;
}

const emailPayloads = async (db: Database): Promise<EmailPayload[]> =>
  (
    await db.query.job.findMany({
      where: { kind: "email.send" },
      orderBy: { createdAt: "asc", id: "asc" },
    })
  ).map(({ payload }) => payload as EmailPayload);

// Every queued email with the addresses it would go to if it were sent now. An address is
// undefined when the person it names is no longer in the database.
export const emailsSent = async (db: Database) => {
  const [payloads, guests, members] = await Promise.all([
    emailPayloads(db),
    db.query.guest.findMany({ columns: { id: true, email: true } }),
    db.query.eventMember.findMany({ columns: { id: true, email: true } }),
  ]);
  const emailOf = new Map(
    [...guests, ...members].map(({ id, email }) => [id, email])
  );

  return payloads.map((queued) => ({
    subject: queued.subject,
    text: queued.text,
    to: queued.to ?? emailOf.get(queued.guestId ?? queued.memberId ?? ""),
    replyTo: queued.replyTo ?? emailOf.get(queued.replyToId ?? ""),
  }));
};

// How every queued email names its people, exactly as its job holds them.
export const emailRecipients = async (db: Database) =>
  (await emailPayloads(db)).map(
    ({ subject: _subject, text: _text, html: _html, ...people }) => people
  );

export const lastEmailedToken = async (db: Database): Promise<string> => {
  const sent = await emailsSent(db);
  // The latest email carrying a guest link; hosts' emails have none.
  const token = sent
    .map(({ text }) => text.match(TOKEN_IN_LINK)?.groups?.token)
    .findLast((found) => found !== undefined);

  if (!token) {
    throw new Error("No guest link was emailed");
  }

  return token;
};

export const lastEmailedGuest = async (db: Database): Promise<Guest> => {
  const found = await findGuestByToken(db, await lastEmailedToken(db));

  if (!found) {
    throw new Error("Token did not find the guest");
  }

  return found;
};

export const meetingsOf = async (db: Database, eventId: string) =>
  await db.query.meeting.findMany({
    where: { eventId },
    orderBy: { startsAt: "asc" },
    with: {
      meetingHosts: { columns: { memberId: true } },
      meetingTeams: { columns: { teamId: true } },
      meetingGuests: { columns: { guestId: true } },
    },
  });
