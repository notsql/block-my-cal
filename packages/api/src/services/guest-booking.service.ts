import type { Database } from "@bmc/db";
import { EventAccess } from "@bmc/models/event";
import type { Booking, BookingWithEvent } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import { ORPCError } from "@orpc/server";

import { guestChoicesEmail } from "../emails/guest-choices";
import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import { moduleError } from "../lib/errors";
import { newToken } from "../lib/token";
import type { BookableEvent } from "./event.service";
import { getPublicEvent, lockEvent } from "./event.service";
import { findOrganiserEmail } from "./event-member.service";
import {
  findBooking,
  findGuest,
  findGuestWithEvent,
  guestLink,
  guestNotFound,
  insertGuest,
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
  to: string,
  link: string
): Promise<void> => {
  const replyTo = await findOrganiserEmail(db, found.id);

  if (!replyTo) {
    throw new Error(`[${MODULE}] Event ${found.id} has no active organiser`);
  }

  await enqueueEmail(
    db,
    guestChoicesEmail({ to, replyTo, eventName: found.name, link })
  );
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

export const getBookingWithEvent = async (
  db: Database,
  guestId: string
): Promise<BookingWithEvent> => {
  const booking = await getBooking(db, guestId);

  try {
    return { ...booking, event: await getPublicEvent(db, booking.publicSlug) };
  } catch (error) {
    // Not found or not published: the page says so, and still shows the booking.
    if (error instanceof ORPCError) {
      return { ...booking, event: null };
    }

    throw error;
  }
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
      sendChoicesEmail(
        tx,
        found,
        request.email,
        guestLink(request.webUrl, token)
      ),
      getBooking(tx, created.id),
    ]);

    return booking;
  });
};

// Through the guest's own link. An invited guest's first choices also come through here.
export const changeChoices = async (
  db: Database,
  request: Choices & {
    eventId: string;
    guestId: string;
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

    await placeChoices(tx, current.event.id, request.guestId, request);

    // The booking read does not touch the email queue, so it is sent alongside.
    const [, booking] = await Promise.all([
      sendChoicesEmail(
        tx,
        current.event,
        current.email,
        guestLink(request.webUrl, request.token)
      ),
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

    const [, replyTo] = await Promise.all([
      lockEvent(tx, found.eventId),
      findOrganiserEmail(tx, found.eventId),
    ]);

    if (!replyTo) {
      throw new Error(
        `[${MODULE}] Event ${found.eventId} has no active organiser`
      );
    }

    const left = await leaveMeeting(tx, guestId, replyTo);

    // Single statements, run in this order on the one connection: the booking is read last.
    const [, , booking] = await Promise.all([
      left
        ? enqueueEmail(
            tx,
            meetingCancelledEmail({ ...left, to: found.email, replyTo })
          )
        : undefined,
      setGuestStatus(tx, guestId, GuestStatus.Cancelled),
      getBooking(tx, guestId),
    ]);

    return booking;
  });
