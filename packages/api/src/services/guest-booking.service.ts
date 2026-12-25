import type { Database } from "@bmc/db";
import { EventAccess } from "@bmc/models/event";
import type { Booking, BookingWithEvent } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";

import { guestChoicesEmail } from "../emails/guest-choices";
import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import { moduleError } from "../lib/errors";
import { newToken } from "../lib/token";
import { enqueueSheetSync } from "./connection.service";
import type { BookableEvent } from "./event.service";
import { lockEvent } from "./event.service";
import { findOrganiserId } from "./event-member.service";
import {
  findBooking,
  findBookingByToken,
  findGuest,
  findGuestWithEvent,
  guestLink,
  guestNotFound,
  insertGuest,
  invalidGuestLink,
  setGuestName,
  setGuestStatus,
} from "./guest.service";
import type { Choices } from "./guest-slot.service";
import { findPublicEvent, placeChoices } from "./guest-slot.service";
import { enqueueEmail } from "./job.service";
import { leaveMeeting } from "./meeting.service";

// A guest's own booking, reached through the open booking link or their emailed link.
const MODULE = "guestBooking";

// A guest can change their choices until their meeting is sent.
const CHANGEABLE: GuestStatus[] = [
  GuestStatus.Invited,
  GuestStatus.Submitted,
  GuestStatus.Drafted,
  GuestStatus.Unassigned,
];

const sendChoicesEmail = async (
  db: Database,
  found: BookableEvent,
  guestId: string,
  link: string
): Promise<void> => {
  const replyToId = await findOrganiserId(db, found.id);

  if (!replyToId) {
    throw new Error(`[${MODULE}] Event ${found.id} has no active organiser`);
  }

  await enqueueEmail(db, {
    ...guestChoicesEmail({ eventName: found.name, link }),
    guestId,
    replyToId,
  });
};

export const getBooking = async (
  db: Database,
  guestId: string
): Promise<Booking> => {
  const found = await findBooking(db, guestId);

  if (!found) {
    throw guestNotFound();
  }

  return found;
};

export const getBookingByToken = async (
  db: Database,
  token: string
): Promise<BookingWithEvent> => {
  const found = await findBookingByToken(db, token);

  if (!found) {
    throw invalidGuestLink();
  }

  return found;
};

// The open booking link: creates the guest and places their choices in one transaction,
// so a guest whose times are taken is not left behind.
export const submitBooking = async (
  db: Database,
  request: Choices & {
    email: string;
    name: string;
    now: Date;
    slug: string;
    webUrl: string;
  }
): Promise<Booking> => {
  const found = await findPublicEvent(db, request.slug);

  if (found.access !== EventAccess.Open) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "This event is by invitation only"
    );
  }

  return await db.transaction(async (tx) => {
    const { token, hash } = await newToken();
    const created = await insertGuest(tx, {
      eventId: found.id,
      name: request.name,
      email: request.email,
      tokenHash: hash,
      status: GuestStatus.Submitted,
    });

    if (!created) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This email has already booked; use the link we sent to it"
      );
    }

    await placeChoices(tx, found.id, created.id, request);

    // The booking read does not touch the email queue, so it is sent alongside.
    const [, booking] = await Promise.all([
      sendChoicesEmail(tx, found, created.id, guestLink(request.webUrl, token)),
      getBooking(tx, created.id),
    ]);
    // Not a guest procedure, which would queue it: a new guest has no link yet.
    await enqueueSheetSync(tx, found.id);

    return booking;
  });
};

// Through the guest's own link. An invited guest's first choices also come through here,
// with their name if they were invited without one.
export const changeChoices = async (
  db: Database,
  request: Choices & {
    eventId: string;
    guestId: string;
    name?: string;
    now: Date;
    token: string;
    webUrl: string;
  }
): Promise<Booking> =>
  await db.transaction(async (tx) => {
    // The lock comes before the status read, so an organiser cannot send the guest's meeting in
    // between. The read is sent behind it on the same connection, so it runs once it is held.
    const [, current] = await Promise.all([
      lockEvent(tx, request.eventId),
      findGuestWithEvent(tx, request.guestId),
    ]);

    if (!current) {
      throw guestNotFound();
    }

    if (!CHANGEABLE.includes(current.status)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This booking can no longer be changed"
      );
    }

    const newName = current.name === "" ? request.name : undefined;

    if (current.name === "" && !newName) {
      throw moduleError(MODULE, "BAD_REQUEST", "Enter your name");
    }

    await placeChoices(tx, current.event.id, request.guestId, request);

    // The booking read does not touch the email queue, so it is sent alongside, behind the name.
    const [, , booking] = await Promise.all([
      sendChoicesEmail(
        tx,
        current.event,
        request.guestId,
        guestLink(request.webUrl, request.token)
      ),
      newName ? setGuestName(tx, request.guestId, newName) : undefined,
      getBooking(tx, request.guestId),
    ]);

    return booking;
  });

// A guest whose meeting was sent leaves it: they are told it is cancelled, and so is the
// panel if nobody else is in it.
export const cancelBooking = async (
  db: Database,
  guestId: string
): Promise<Booking> =>
  await db.transaction(async (tx) => {
    const found = await findGuest(tx, guestId);

    if (!found) {
      throw guestNotFound();
    }

    const [, replyToId] = await Promise.all([
      lockEvent(tx, found.eventId),
      findOrganiserId(tx, found.eventId),
    ]);

    if (!replyToId) {
      throw new Error(
        `[${MODULE}] Event ${found.eventId} has no active organiser`
      );
    }

    const left = await leaveMeeting(tx, guestId, replyToId);

    // Single statements, run in this order on the one connection: the booking is read last.
    const [, , booking] = await Promise.all([
      left
        ? enqueueEmail(tx, {
            ...meetingCancelledEmail(left),
            guestId,
            replyToId,
          })
        : undefined,
      setGuestStatus(tx, guestId, GuestStatus.Cancelled),
      getBooking(tx, guestId),
    ]);

    return booking;
  });
