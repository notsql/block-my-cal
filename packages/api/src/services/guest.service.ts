import type { Database } from "@bmc/db";
import type { Guest, NewGuest } from "@bmc/db/schema/guest";
import { guest } from "@bmc/db/schema/guest";
import { guestEmailCode } from "@bmc/db/schema/guest-email-code";
import { guestSlotChoice } from "@bmc/db/schema/guest-slot-choice";
import { guestTeam } from "@bmc/db/schema/guest-team";
import type {
  Booking,
  BookingWithEvent,
  GuestView,
  VisibleGuestStatus,
} from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import { MeetingStatus } from "@bmc/models/meeting";
import type { AnyColumn, SQL } from "drizzle-orm";
import { and, count, EmptyFilter, eq, gt, inArray, ne, sql } from "drizzle-orm";

import { guestInvitationEmail } from "../emails/guest-invitation";
import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import { moduleError } from "../lib/errors";
import { joinUrlOf } from "../lib/join-url";
import { hashToken, newToken } from "../lib/token";
import { calendarLinksQuery } from "./connection.service";
import type { BookableEvent } from "./event.service";
import {
  bookableColumns,
  eventNotFound,
  findEvent,
  guestsMayChange,
  isPublished,
  lockEvent,
  publicEventQuery,
} from "./event.service";
import { enqueueEmail } from "./job.service";
import { leaveMeeting } from "./meeting.service";

// Guests as organisers and hosts manage them.
const MODULE = "guest";

export const guestNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Guest not found");

// A guest's link token that matches no guest: a wrong, old or cancelled link.
export const invalidGuestLink = () =>
  moduleError(MODULE, "UNAUTHORIZED", "This link is not valid");

export const guestLink = (webUrl: string, token: string): string =>
  `${webUrl}/g/${token}`;

// For a relational query's `where` on guests. A saved draft is a row here too, but nobody else
// sees it as a guest, so every read of guests leaves drafts out.
export const notDraft = { status: { ne: GuestStatus.Draft } } as const;

// For a relational query's `where` on guests: the one a token opens. It is that of their link,
// or the live proof that entering an emailed code gave for their address and event. A union,
// so that a link is still found by its index.
const openedBy = async (db: Database, token: string) => {
  const hash = await hashToken(token);
  const opened = db
    .select({ id: guest.id })
    .from(guest)
    .where(eq(guest.tokenHash, hash))
    .unionAll(
      db
        .select({ id: guest.id })
        .from(guestEmailCode)
        .innerJoin(
          guest,
          and(
            eq(guest.eventId, guestEmailCode.eventId),
            eq(guest.email, guestEmailCode.email)
          )
        )
        .where(
          and(
            eq(guestEmailCode.proofHash, hash),
            gt(guestEmailCode.proofExpiresAt, sql`now()`)
          )
        )
    );

  return {
    ...notDraft,
    RAW: (found: { id: AnyColumn }): SQL => inArray(found.id, opened),
  };
};

// Narrows the type of a status read with drafts left out.
const visibleStatus = (status: GuestStatus): VisibleGuestStatus => {
  if (status === GuestStatus.Draft) {
    throw new Error(`[${MODULE}] A draft was read as a guest`);
  }

  return status;
};

const viewColumns = {
  id: guest.id,
  eventId: guest.eventId,
  name: guest.name,
  email: guest.email,
  status: guest.status,
  submittedAt: guest.submittedAt,
};

const findGuestByTokenHash = async (
  db: Database,
  tokenHash: string
): Promise<Guest | undefined> =>
  await db.query.guest.findFirst({ where: { tokenHash, ...notDraft } });

export const findGuest = async (
  db: Database,
  guestId: string
): Promise<Pick<Guest, "eventId" | "id" | "status"> | undefined> =>
  await db.query.guest.findFirst({
    where: { id: guestId, ...notDraft },
    columns: { id: true, eventId: true, status: true },
  });

// Guests' addresses by ID; one no longer in the database has none.
export const listGuestEmails = async (
  db: Database,
  guestIds: string[]
): Promise<Map<string, string>> => {
  if (guestIds.length === 0) {
    return new Map();
  }

  const guests = await db.query.guest.findMany({
    where: { id: { in: guestIds }, ...notDraft },
    columns: { id: true, email: true },
  });

  return new Map(guests.map(({ id, email }) => [id, email]));
};

export interface GuestFilter {
  // Only guests on a meeting this member hosts that is not cancelled.
  hostMemberId?: string;
}

// For a relational query's `where` on a guest's meetings.
const onMeetingOf = ({ hostMemberId }: GuestFilter) =>
  hostMemberId
    ? {
        meeting: {
          status: { ne: MeetingStatus.Cancelled },
          meetingHosts: { memberId: hostMemberId },
        },
      }
    : EmptyFilter;

export const findEventGuest = async (
  db: Database,
  eventId: string,
  guestId: string,
  filter: GuestFilter = {}
): Promise<Guest | undefined> =>
  await db.query.guest.findFirst({
    where: {
      id: guestId,
      eventId,
      ...notDraft,
      meetingGuests: onMeetingOf(filter),
    },
  });

export const hasGuestWithEmail = async (
  db: Database,
  eventId: string,
  email: string
): Promise<boolean> => {
  const found = await db.query.guest.findFirst({
    where: { eventId, email, ...notDraft },
    columns: { id: true },
  });

  return found !== undefined;
};

export const findGuestWithEvent = async (
  db: Database,
  guestId: string
): Promise<
  | (Pick<Guest, "name" | "status" | "tokenHash"> & { event: BookableEvent })
  | undefined
> =>
  await db.query.guest.findFirst({
    where: { id: guestId, ...notDraft },
    columns: { name: true, status: true, tokenHash: true },
    with: { event: { columns: bookableColumns } },
  });

export const listGuests = async (
  db: Database,
  eventId: string,
  filter: GuestFilter = {}
): Promise<GuestView[]> => {
  const guests = await db.query.guest.findMany({
    where: { eventId, ...notDraft, meetingGuests: onMeetingOf(filter) },
    columns: {
      id: true,
      eventId: true,
      name: true,
      email: true,
      status: true,
      submittedAt: true,
    },
    orderBy: { createdAt: "asc", id: "asc" },
    with: {
      guestTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      slotChoices: {
        columns: { startsAt: true },
        orderBy: { startsAt: "asc" },
      },
      meetingGuests: {
        columns: { meetingId: true },
        where: { meeting: { status: { ne: MeetingStatus.Cancelled } } },
      },
    },
  });

  return guests.map(
    ({ guestTeams, slotChoices, meetingGuests, status, ...listed }) => ({
      ...listed,
      status: visibleStatus(status),
      teamIds: guestTeams.map(({ teamId }) => teamId),
      slotStarts: slotChoices.map(({ startsAt }) => startsAt),
      meetingId: meetingGuests[0]?.meetingId ?? null,
    })
  );
};

const readBooking = async (
  db: Database,
  where: { id: string } | Awaited<ReturnType<typeof openedBy>>
) =>
  await db.query.guest.findFirst({
    where: { ...where, ...notDraft },
    columns: { name: true, email: true, status: true },
    with: {
      event: publicEventQuery,
      answers: { columns: { itemId: true, value: true } },
      guestTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      slotChoices: {
        columns: { startsAt: true },
        orderBy: { startsAt: "asc" },
      },
      meetingGuests: {
        columns: {},
        where: { meeting: { status: MeetingStatus.Sent } },
        with: {
          meeting: {
            columns: {
              startsAt: true,
              endsAt: true,
              format: true,
              meetUrl: true,
            },
            with: {
              calendarEvents: { columns: { kind: true } },
              // Apart from the event above, which is public: its own link is not.
              event: {
                columns: { video: true, videoUrl: true },
                with: { connections: calendarLinksQuery },
              },
              room: { columns: { name: true } },
            },
          },
        },
      },
    },
  });

type FoundBooking = NonNullable<Awaited<ReturnType<typeof readBooking>>>;

type SentMeeting = NonNullable<
  FoundBooking["meetingGuests"][number]["meeting"]
>;

// Only the calendar linked first invites people, so being on the other is not enough. Once
// all are unlinked, the invite already sent still stands.
const isInvited = ({ calendarEvents, event }: SentMeeting): boolean => {
  const inviting = event.connections[0]?.kind;

  if (inviting === undefined) {
    return calendarEvents.length > 0;
  }

  return calendarEvents.some(({ kind }) => kind === inviting);
};

const toBooking = (found: FoundBooking): Booking => {
  const sent = found.meetingGuests[0]?.meeting;

  return {
    name: found.name,
    email: found.email,
    status: visibleStatus(found.status),
    eventName: found.event.name,
    publicSlug: found.event.publicSlug,
    teamIds: found.guestTeams.map(({ teamId }) => teamId),
    slotStarts: found.slotChoices.map(({ startsAt }) => startsAt),
    meeting: sent
      ? {
          startsAt: sent.startsAt,
          endsAt: sent.endsAt,
          format: sent.format,
          roomName: sent.room?.name ?? null,
          meetUrl: joinUrlOf(sent.event, sent),
          onOrganiserCalendar: isInvited(sent),
        }
      : null,
  };
};

export const findBooking = async (
  db: Database,
  guestId: string
): Promise<Booking | undefined> => {
  const found = await readBooking(db, { id: guestId });

  return found ? toBooking(found) : undefined;
};

// The booking a token opens and, while it is published, its event: the guest's page
// in one query, with no separate lookup of the guest first.
export const findBookingByToken = async (
  db: Database,
  token: string
): Promise<BookingWithEvent | undefined> => {
  const found = await readBooking(db, await openedBy(db, token));

  if (!found) {
    return;
  }

  return {
    ...toBooking(found),
    answers: found.answers,
    event: isPublished(found.event.status) ? found.event : null,
  };
};

// Undefined when the event already has a guest with that email. A draft saved by that address
// gives way to the new guest, with everything in it. Call it under the event's lock, so that
// no draft is saved between the two statements.
export const insertGuest = async (
  db: Database,
  values: Pick<NewGuest, "eventId" | "name" | "email" | "tokenHash"> & {
    status: VisibleGuestStatus;
  }
): Promise<
  Omit<GuestView, "teamIds" | "slotStarts" | "meetingId"> | undefined
> => {
  // Sent together, in this order.
  const [, [created]] = await Promise.all([
    db
      .delete(guest)
      .where(
        and(
          eq(guest.eventId, values.eventId),
          eq(guest.email, values.email),
          eq(guest.status, GuestStatus.Draft)
        )
      ),
    db
      .insert(guest)
      .values(values)
      .onConflictDoNothing({ target: [guest.eventId, guest.email] })
      .returning(viewColumns),
  ]);

  return created && { ...created, status: values.status };
};

export const setGuestStatus = async (
  db: Database,
  guestId: string,
  status: GuestStatus
): Promise<void> => {
  await db.update(guest).set({ status }).where(eq(guest.id, guestId));
};

export const setGuestName = async (
  db: Database,
  guestId: string,
  name: string
): Promise<void> => {
  await db.update(guest).set({ name }).where(eq(guest.id, guestId));
};

// Replaces the guest's teams and times. Neither may name one twice.
export const replaceTeamsAndTimes = async (
  db: Database,
  guestId: string,
  { slotStarts, teamIds }: { slotStarts: Date[]; teamIds: string[] }
): Promise<void> => {
  // Sent together: they run in this order on the one connection, the deletes first.
  // No teams is the All team, which has no rows.
  await Promise.all([
    db.delete(guestTeam).where(eq(guestTeam.guestId, guestId)),
    db.delete(guestSlotChoice).where(eq(guestSlotChoice.guestId, guestId)),
    ...(teamIds.length === 0
      ? []
      : [
          db
            .insert(guestTeam)
            .values(teamIds.map((teamId) => ({ guestId, teamId }))),
        ]),
    ...(slotStarts.length === 0
      ? []
      : [
          db
            .insert(guestSlotChoice)
            .values(slotStarts.map((startsAt) => ({ guestId, startsAt }))),
        ]),
  ]);
};

// Replaces the guest's teams and times, and records when they made them.
export const replaceGuestChoices = async (
  db: Database,
  guestId: string,
  choices: {
    slotStarts: Date[];
    status: GuestStatus;
    submittedAt: Date;
    teamIds: string[];
  }
): Promise<void> => {
  await Promise.all([
    replaceTeamsAndTimes(db, guestId, choices),
    db
      .update(guest)
      .set({ status: choices.status, submittedAt: choices.submittedAt })
      .where(eq(guest.id, guestId)),
  ]);
};

export const deleteGuestRow = async (
  db: Database,
  guestId: string
): Promise<void> => {
  await db.delete(guest).where(eq(guest.id, guestId));
};

export const teamChosenByGuests = async (
  db: Database,
  teamId: string
): Promise<boolean> => {
  const chosen = await db.query.guestTeam.findFirst({
    where: { teamId, guest: notDraft },
    columns: { guestId: true },
  });

  return chosen !== undefined;
};

// An aggregate, so a select with GROUP BY rather than the relational query API.
export const countGuestsByStatus = async (
  db: Database,
  eventId: string
): Promise<Record<VisibleGuestStatus, number>> => {
  const rows = await db
    .select({ status: guest.status, total: count() })
    .from(guest)
    .where(and(eq(guest.eventId, eventId), ne(guest.status, GuestStatus.Draft)))
    .groupBy(guest.status);
  const counts: Record<VisibleGuestStatus, number> = {
    [GuestStatus.Invited]: 0,
    [GuestStatus.Submitted]: 0,
    [GuestStatus.Drafted]: 0,
    [GuestStatus.Sent]: 0,
    [GuestStatus.Accepted]: 0,
    [GuestStatus.Unassigned]: 0,
    [GuestStatus.Cancelled]: 0,
  };

  for (const { status, total } of rows) {
    counts[visibleStatus(status)] = total;
  }

  return counts;
};

// Guests with choices but no meeting, in the order they made their choices.
export const listWaitingGuests = async (
  db: Database,
  eventId: string,
  guestIds?: string[]
): Promise<
  {
    id: string;
    slotStarts: Date[];
    status: GuestStatus;
    teamIds: string[];
  }[]
> => {
  const waiting = await db.query.guest.findMany({
    where: {
      eventId,
      id: guestIds === undefined ? EmptyFilter : { in: guestIds },
      status: { in: [GuestStatus.Submitted, GuestStatus.Unassigned] },
    },
    columns: { id: true, status: true },
    orderBy: { submittedAt: "asc", id: "asc" },
    with: {
      guestTeams: { columns: { teamId: true } },
      slotChoices: { columns: { startsAt: true } },
    },
  });

  return waiting.map(({ id, status, guestTeams, slotChoices }) => ({
    id,
    status,
    teamIds: guestTeams.map(({ teamId }) => teamId),
    slotStarts: slotChoices.map(({ startsAt }) => startsAt),
  }));
};

export const setGuestsStatus = async (
  db: Database,
  guestIds: string[],
  status: GuestStatus
): Promise<void> => {
  if (guestIds.length === 0) {
    return;
  }

  await db.update(guest).set({ status }).where(inArray(guest.id, guestIds));
};

// Gives the guest a new link; the old one stops working. Only the hash is stored, so an
// email that needs the guest's link has to issue a new one.
export const rotateGuestToken = async (
  db: Database,
  guestId: string
): Promise<string> => {
  const { token, hash } = await newToken();

  await db.update(guest).set({ tokenHash: hash }).where(eq(guest.id, guestId));

  return token;
};

export interface IssuedToken {
  guestId: string;
  hash: string;
  token: string;
}

// New links for many guests, not yet stored. Hashing takes time, so a caller can finish it
// before the round trip that stores them.
export const issueGuestTokens = async (
  guestIds: string[]
): Promise<IssuedToken[]> =>
  await Promise.all(
    [...new Set(guestIds)].map(async (guestId) => ({
      guestId,
      ...(await newToken()),
    }))
  );

// Stores issued links in one statement; each guest's old link stops working.
export const storeGuestTokens = async (
  db: Database,
  issued: IssuedToken[]
): Promise<void> => {
  if (issued.length === 0) {
    return;
  }

  const cases = issued.map(
    ({ guestId, hash }) => sql`when ${guestId} then ${hash}`
  );

  await db
    .update(guest)
    .set({ tokenHash: sql`case ${guest.id} ${sql.join(cases, sql` `)} end` })
    .where(
      inArray(
        guest.id,
        issued.map(({ guestId }) => guestId)
      )
    );
};

// rotateGuestToken for many guests, in one statement. Returns each guest's new token.
export const rotateGuestTokens = async (
  db: Database,
  guestIds: string[]
): Promise<Map<string, string>> => {
  const issued = await issueGuestTokens(guestIds);

  await storeGuestTokens(db, issued);

  return new Map(issued.map(({ guestId, token }) => [guestId, token]));
};

export const findGuestByToken = async (
  db: Database,
  token: string
): Promise<Guest | undefined> =>
  await findGuestByTokenHash(db, await hashToken(token));

// The event's guest whom the token opens, if it is one's.
export const findEventGuestByToken = async (
  db: Database,
  eventId: string,
  token: string
): Promise<Pick<Guest, "id" | "status"> | undefined> =>
  await db.query.guest.findFirst({
    where: { eventId, ...(await openedBy(db, token)) },
    columns: { id: true, status: true },
  });

// Only what a guest's procedures need to know who is calling.
export const findGuestIdentityByToken = async (
  db: Database,
  token: string
): Promise<Pick<Guest, "eventId" | "id"> | undefined> =>
  await db.query.guest.findFirst({
    where: await openedBy(db, token),
    columns: { id: true, eventId: true },
  });

export const inviteGuest = async (
  db: Database,
  invite: {
    email: string;
    eventId: string;
    inviter: { memberId: string; name: string };
    name: string;
    webUrl: string;
  }
): Promise<GuestView> => {
  const found = await findEvent(db, invite.eventId);

  if (!found) {
    throw eventNotFound();
  }

  return await db.transaction(async (tx) => {
    const { token, hash } = await newToken();
    // The insert is sent behind the lock on the same connection, so it runs once it is held.
    const [, created] = await Promise.all([
      lockEvent(tx, invite.eventId),
      insertGuest(tx, {
        eventId: invite.eventId,
        name: invite.name,
        email: invite.email,
        tokenHash: hash,
        status: GuestStatus.Invited,
      }),
    ]);

    if (!created) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This event already has a guest with that email"
      );
    }

    await enqueueEmail(tx, {
      ...guestInvitationEmail({
        canChange: guestsMayChange(found),
        inviterName: invite.inviter.name,
        eventName: found.name,
        link: guestLink(invite.webUrl, token),
      }),
      guestId: created.id,
      replyToId: invite.inviter.memberId,
    });

    return { ...created, teamIds: [], slotStarts: [], meetingId: null };
  });
};

// Deletes the guest and their choices; their personal data goes with them. A guest whose
// meeting was sent is told it is cancelled, by address, as their row is gone by then.
export const removeGuest = async (
  db: Database,
  removal: {
    eventId: string;
    guestId: string;
    // The member removing them.
    replyTo: { email: string; id: string };
  }
): Promise<void> => {
  await db.transaction(async (tx) => {
    // The read is sent behind the lock on the same connection, so it runs once the lock is held.
    const [, found] = await Promise.all([
      lockEvent(tx, removal.eventId),
      findEventGuest(tx, removal.eventId, removal.guestId),
    ]);

    if (!found) {
      throw guestNotFound();
    }

    const left = await leaveMeeting(tx, found.id, removal.replyTo.id);

    await Promise.all([
      left
        ? enqueueEmail(tx, {
            ...meetingCancelledEmail(left),
            to: found.email,
            replyTo: removal.replyTo.email,
          })
        : undefined,
      deleteGuestRow(tx, found.id),
    ]);
  });
};
