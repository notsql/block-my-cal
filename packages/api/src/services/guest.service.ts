import type { Database } from "@bmc/db";
import type { Guest, NewGuest } from "@bmc/db/schema/guest";
import { guest } from "@bmc/db/schema/guest";
import { guestSlotChoice } from "@bmc/db/schema/guest-slot-choice";
import { guestTeam } from "@bmc/db/schema/guest-team";
import { EventAccess } from "@bmc/models/event";
import type { Booking, GuestView } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import { MeetingStatus } from "@bmc/models/meeting";
import { eq } from "drizzle-orm";

import { guestInvitationEmail } from "../emails/guest-invitation";
import { moduleError } from "../lib/errors";
import { hashToken, newToken } from "../lib/token";
import type { BookableEvent } from "./event.service";
import {
  bookableColumns,
  eventNotFound,
  findEvent,
  lockEvent,
} from "./event.service";
import { enqueueEmail } from "./job.service";
import { leaveDraftMeetings } from "./meeting.service";

// Guests as organisers and hosts manage them.
const MODULE = "guest";

export const WITH_SENT_MEETING: GuestStatus[] = [
  GuestStatus.Sent,
  GuestStatus.Accepted,
];

export const guestNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Guest not found");

export const guestLink = (webUrl: string, token: string): string =>
  `${webUrl}/g/${token}`;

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
  await db.query.guest.findFirst({ where: { tokenHash } });

export const findGuest = async (
  db: Database,
  guestId: string
): Promise<Guest | undefined> =>
  await db.query.guest.findFirst({ where: { id: guestId } });

export const findEventGuest = async (
  db: Database,
  eventId: string,
  guestId: string
): Promise<Guest | undefined> =>
  await db.query.guest.findFirst({ where: { id: guestId, eventId } });

export const findGuestWithEvent = async (
  db: Database,
  guestId: string
): Promise<
  | { email: string; event: BookableEvent | null; status: GuestStatus }
  | undefined
> =>
  await db.query.guest.findFirst({
    where: { id: guestId },
    columns: { email: true, status: true },
    with: { event: { columns: bookableColumns } },
  });

export const listGuests = async (
  db: Database,
  eventId: string
): Promise<GuestView[]> => {
  const guests = await db.query.guest.findMany({
    where: { eventId },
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
    ({ guestTeams, slotChoices, meetingGuests, ...listed }) => ({
      ...listed,
      teamIds: guestTeams.map(({ teamId }) => teamId),
      slotStarts: slotChoices.map(({ startsAt }) => startsAt),
      meetingId: meetingGuests[0]?.meetingId ?? null,
    })
  );
};

export const findBooking = async (
  db: Database,
  guestId: string
): Promise<Booking | undefined> => {
  const found = await db.query.guest.findFirst({
    where: { id: guestId },
    columns: { name: true, email: true, status: true },
    with: {
      event: { columns: { name: true, publicSlug: true } },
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
            columns: { startsAt: true, endsAt: true, format: true },
            with: { room: { columns: { name: true } } },
          },
        },
      },
    },
  });

  if (!found?.event) {
    return;
  }

  const sent = found.meetingGuests[0]?.meeting;

  return {
    name: found.name,
    email: found.email,
    status: found.status,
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
        }
      : null,
  };
};

// Undefined when the event already has a guest with that email.
export const insertGuest = async (
  db: Database,
  values: Pick<NewGuest, "eventId" | "name" | "email" | "tokenHash" | "status">
): Promise<
  Omit<GuestView, "teamIds" | "slotStarts" | "meetingId"> | undefined
> => {
  const [created] = await db
    .insert(guest)
    .values(values)
    .onConflictDoNothing({ target: [guest.eventId, guest.email] })
    .returning(viewColumns);

  return created;
};

export const setGuestStatus = async (
  db: Database,
  guestId: string,
  status: GuestStatus
): Promise<void> => {
  await db.update(guest).set({ status }).where(eq(guest.id, guestId));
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
  await db.delete(guestTeam).where(eq(guestTeam.guestId, guestId));
  await db.delete(guestSlotChoice).where(eq(guestSlotChoice.guestId, guestId));
  await db
    .insert(guestTeam)
    .values(choices.teamIds.map((teamId) => ({ guestId, teamId })));
  await db
    .insert(guestSlotChoice)
    .values(choices.slotStarts.map((startsAt) => ({ guestId, startsAt })));
  await db
    .update(guest)
    .set({ status: choices.status, submittedAt: choices.submittedAt })
    .where(eq(guest.id, guestId));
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
    where: { teamId },
    columns: { guestId: true },
  });

  return chosen !== undefined;
};

export const findGuestByToken = async (
  db: Database,
  token: string
): Promise<Guest | undefined> =>
  await findGuestByTokenHash(db, await hashToken(token));

export const inviteGuest = async (
  db: Database,
  invite: {
    email: string;
    eventId: string;
    inviter: { email: string; name: string };
    name: string;
    webUrl: string;
  }
): Promise<GuestView> => {
  const found = await findEvent(db, invite.eventId);

  if (!found) {
    throw eventNotFound();
  }

  if (found.access !== EventAccess.InviteOnly) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "Open events take bookings through their public link"
    );
  }

  return await db.transaction(async (tx) => {
    const { token, hash } = await newToken();
    const created = await insertGuest(tx, {
      eventId: invite.eventId,
      name: invite.name,
      email: invite.email,
      tokenHash: hash,
      status: GuestStatus.Invited,
    });

    if (!created) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This event already has a guest with that email"
      );
    }

    await enqueueEmail(
      tx,
      guestInvitationEmail({
        to: invite.email,
        replyTo: invite.inviter.email,
        inviterName: invite.inviter.name,
        eventName: found.name,
        link: guestLink(invite.webUrl, token),
      })
    );

    return { ...created, teamIds: [], slotStarts: [], meetingId: null };
  });
};

// Deletes the guest and their choices; their personal data goes with them.
export const removeGuest = async (
  db: Database,
  removal: { eventId: string; guestId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    await lockEvent(tx, removal.eventId);

    const found = await findEventGuest(tx, removal.eventId, removal.guestId);

    if (!found) {
      throw guestNotFound();
    }

    if (WITH_SENT_MEETING.includes(found.status)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This guest's meeting has been sent; cancel it first"
      );
    }

    await leaveDraftMeetings(tx, removal.guestId);
    await deleteGuestRow(tx, removal.guestId);
  });
};
