import type { Database } from "@bmc/db";
import { ChangeScope } from "@bmc/models/event";
import type { FormAnswer } from "@bmc/models/form-item";
import type {
  Booking,
  BookingWithEvent,
  SubmittedBooking,
} from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";

import { guestChoicesEmail } from "../emails/guest-choices";
import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import { moduleError } from "../lib/errors";
import { hashToken, newToken } from "../lib/token";
import { enqueueSheetSync } from "./connection.service";
import type { BookableEvent } from "./event.service";
import {
  eventNotFound,
  findEvent,
  guestsMayChange,
  lockEvent,
} from "./event.service";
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
  rotateGuestToken,
  setGuestName,
  setGuestStatus,
} from "./guest.service";
import { hasSameAnswers, saveAnswers } from "./guest-answer.service";
import {
  alreadyBooked,
  assertMayBook,
  assertOpenAccess,
  deleteEmailCode,
} from "./guest-email-code.service";
import type { Choices } from "./guest-slot.service";
import {
  assertMayChoose,
  assertTakingChoices,
  findPublicEvent,
  placeChoices,
} from "./guest-slot.service";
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

// Those who already have choices that stand. An unassigned guest has been asked to choose
// again, and an invited one has not chosen yet, so neither is changing a booking.
const HOLDING_CHOICES: GuestStatus[] = [
  GuestStatus.Submitted,
  GuestStatus.Drafted,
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
    ...guestChoicesEmail({
      canChange: guestsMayChange(found),
      eventName: found.name,
      link,
    }),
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
    answers?: FormAnswer[];
    email: string;
    name: string;
    now: Date;
    // What verifying the address gave, for an event that asks for it.
    proof?: string;
    slug: string;
    webUrl: string;
  }
): Promise<SubmittedBooking> => {
  const found = await findPublicEvent(db, request.slug);

  assertOpenAccess(found);

  return await db.transaction(async (tx) => {
    // The event's email rules and form are read behind the lock, so that neither can change
    // before the booking is stored.
    const [, current] = await Promise.all([
      lockEvent(tx, found.id),
      findEvent(tx, found.id),
    ]);

    if (!current) {
      throw eventNotFound();
    }

    // Ahead of the other checks, so that a closed event always says so.
    assertTakingChoices(current, request.now);

    // Ahead of the guest, so that only an address's owner learns that it has already booked.
    await assertMayBook(tx, current, request);

    const { token, hash } = await newToken();
    const created = await insertGuest(tx, {
      eventId: found.id,
      name: request.name,
      email: request.email,
      tokenHash: hash,
      status: GuestStatus.Submitted,
    });

    if (!created) {
      throw alreadyBooked();
    }

    await saveAnswers(tx, {
      answers: request.answers ?? [],
      eventId: found.id,
      guestId: created.id,
    });
    await placeChoices(tx, found.id, created.id, request);

    // The booking read does not touch the email queue, so it is sent alongside.
    const [, , booking] = await Promise.all([
      sendChoicesEmail(
        tx,
        current,
        created.id,
        guestLink(request.webUrl, token)
      ),
      deleteEmailCode(tx, found.id, request.email),
      getBooking(tx, created.id),
    ]);
    // Not a guest procedure, which would queue it: a new guest has no link yet.
    await enqueueSheetSync(tx, found.id);

    return { ...booking, token };
  });
};

type ChangingGuest = NonNullable<
  Awaited<ReturnType<typeof findGuestWithEvent>>
>;

// Takes the event's lock, then checks that the guest may still change their booking.
const lockForChange = async (
  tx: Database,
  request: { eventId: string; guestId: string; now: Date }
): Promise<ChangingGuest> => {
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

  if (
    HOLDING_CHOICES.includes(current.status) &&
    !guestsMayChange(current.event)
  ) {
    throw moduleError(
      MODULE,
      "FORBIDDEN",
      "This event doesn't let guests change their booking"
    );
  }

  // Ahead of the name and the answers, so that a closed event always says so.
  assertMayChoose(current.event, request.now, current.status);

  return current;
};

// An invited guest's first answers are not a change. An unassigned guest gets this far even on
// an event that lets guests change nothing, but only to choose times again.
const mayChangeAnswers = ({ event, status }: ChangingGuest): boolean =>
  status === GuestStatus.Invited ||
  (guestsMayChange(event) && event.changeScope === ChangeScope.TimesAndAnswers);

const answersAreFixed = () =>
  moduleError(
    MODULE,
    "FORBIDDEN",
    "This event doesn't let guests change their answers"
  );

// Through the guest's own link, or the proof of their address. An invited guest's first
// choices also come through here, with their name if they were invited without one.
export const changeChoices = async (
  db: Database,
  request: Choices & {
    // Replaces the guest's whole set; left out, their stored answers stay.
    answers?: FormAnswer[];
    eventId: string;
    guestId: string;
    name?: string;
    now: Date;
    token: string;
    webUrl: string;
  }
): Promise<Booking> => {
  const usedHash = await hashToken(request.token);

  return await db.transaction(async (tx) => {
    const current = await lockForChange(tx, request);
    const newName = current.name === "" ? request.name : undefined;

    if (current.name === "" && !newName) {
      throw moduleError(MODULE, "BAD_REQUEST", "Enter your name");
    }

    const answers = {
      answers: request.answers ?? [],
      eventId: current.event.id,
      guestId: request.guestId,
    };

    if (mayChangeAnswers(current)) {
      // An invited guest has answered nothing yet, so what is required is missing without a set.
      if (
        request.answers !== undefined ||
        current.status === GuestStatus.Invited
      ) {
        await saveAnswers(tx, answers);
      }
    } else if (
      // An older page sends the stored answers back with the times.
      request.answers !== undefined &&
      !(await hasSameAnswers(tx, answers))
    ) {
      throw answersAreFixed();
    }

    await placeChoices(tx, current.event.id, request.guestId, {
      ...request,
      previousStatus: current.status,
    });

    // A proof soon stops working, and only the hash of their link is stored, so a guest who
    // came with a proof is emailed a new link.
    const linkToken =
      current.tokenHash === usedHash
        ? request.token
        : await rotateGuestToken(tx, request.guestId);

    // The booking read does not touch the email queue, so it is sent alongside, behind the name.
    const [, , booking] = await Promise.all([
      sendChoicesEmail(
        tx,
        current.event,
        request.guestId,
        guestLink(request.webUrl, linkToken)
      ),
      newName ? setGuestName(tx, request.guestId, newName) : undefined,
      getBooking(tx, request.guestId),
    ]);

    return booking;
  });
};

// Only the answers: the times, teams, status and draft meeting stay as they are, and nobody is
// emailed.
export const changeAnswers = async (
  db: Database,
  request: {
    answers: FormAnswer[];
    eventId: string;
    guestId: string;
    now: Date;
  }
): Promise<Booking> =>
  await db.transaction(async (tx) => {
    const current = await lockForChange(tx, request);

    if (!mayChangeAnswers(current)) {
      throw answersAreFixed();
    }

    await saveAnswers(tx, request);

    return await getBooking(tx, request.guestId);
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
