import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import type { Booking } from "@bmc/models/guest";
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

export const TOKEN_IN_LINK = /\/g\/(?<token>[\w-]+)/u;

export const slot = (time: string, day = DAY): Date =>
  new Date(`${day}T${time}:00Z`);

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

export const emailsSent = async (db: Database) =>
  (
    await db.query.job.findMany({
      where: { kind: "email.send" },
      orderBy: { createdAt: "asc" },
    })
  ).map(
    ({ payload }) =>
      payload as { replyTo: string; subject: string; text: string; to: string }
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
