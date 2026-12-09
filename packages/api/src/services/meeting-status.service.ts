import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { Booking } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";

import type { Email } from "../emails/email";
import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import { meetingConfirmedEmail } from "../emails/meeting-confirmed";
import { meetingScheduledEmail } from "../emails/meeting-scheduled";
import { meetingSentEmail } from "../emails/meeting-sent";
import type { MeetingTime } from "../emails/meeting-time";
import { slotReleasedEmail } from "../emails/slot-released";
import { moduleError } from "../lib/errors";
import {
  deleteEvent,
  eventNotFound,
  findEvent,
  lockEvent,
} from "./event.service";
import { findOrganiserEmail } from "./event-member.service";
import {
  findBooking,
  findGuest,
  guestLink,
  guestNotFound,
  rotateGuestToken,
  setGuestStatus,
  setGuestsStatus,
} from "./guest.service";
import { enqueueEmails } from "./job.service";
import {
  findGuestMeeting,
  leaveMeeting,
  listMeetings,
  markMeetingsSent,
  setAccepted,
  setMeetingStatus,
} from "./meeting.service";

// Moving meetings through draft, sent and cancelled, and guests' answers to them.
const MODULE = "meeting";

const meetingNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Meeting not found");

const timeOf = (found: MeetingView, event: Event): MeetingTime => ({
  startsAt: found.startsAt,
  endsAt: found.endsAt,
  timeZone: event.timeZone,
  roomName: found.room?.name ?? null,
});

const findLockedEvent = async (
  db: Database,
  eventId: string
): Promise<Event> => {
  await lockEvent(db, eventId);

  const found = await findEvent(db, eventId);

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

const findEventMeeting = async (
  db: Database,
  eventId: string,
  meetingId: string
): Promise<MeetingView> => {
  const [found] = await listMeetings(db, eventId, { meetingIds: [meetingId] });

  if (!found) {
    throw meetingNotFound();
  }

  return found;
};

// Each guest gets a new link to accept with; each host is told they are on the panel.
const sentEmails = async (
  db: Database,
  event: Event,
  found: MeetingView,
  sent: { replyTo: string; webUrl: string }
): Promise<Email[]> => {
  const time = timeOf(found, event);
  const tokens = await Promise.all(
    found.guests.map(async ({ id }) => await rotateGuestToken(db, id))
  );

  const toGuests = found.guests.map((guest, index) =>
    meetingSentEmail({
      to: guest.email,
      replyTo: sent.replyTo,
      eventName: event.name,
      time,
      link: guestLink(sent.webUrl, tokens[index] ?? ""),
    })
  );
  const toHosts = found.hosts.map(({ email }) =>
    meetingScheduledEmail({
      to: email,
      replyTo: sent.replyTo,
      eventName: event.name,
      time,
      guestNames: found.guests.map(({ name }) => name),
    })
  );

  return [...toGuests, ...toHosts];
};

export const sendMeetings = async (
  db: Database,
  request: {
    eventId: string;
    meetingIds: string[];
    now: Date;
    sender: { email: string; userId: string };
    webUrl: string;
  }
): Promise<MeetingView[]> =>
  await db.transaction(async (tx) => {
    const meetingIds = [...new Set(request.meetingIds)];
    const event = await findLockedEvent(tx, request.eventId);
    const meetings = await listMeetings(tx, request.eventId, { meetingIds });

    if (meetings.length !== meetingIds.length) {
      throw meetingNotFound();
    }

    if (meetings.some(({ status }) => status !== MeetingStatus.Draft)) {
      throw moduleError(MODULE, "CONFLICT", "Only draft meetings can be sent");
    }

    if (meetings.some(({ needsAttention }) => needsAttention)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Fix the meetings that need attention before sending them"
      );
    }

    await markMeetingsSent(tx, {
      meetingIds,
      sentAt: request.now,
      sentBy: request.sender.userId,
    });
    await setGuestsStatus(
      tx,
      meetings.flatMap(({ guests }) => guests.map(({ id }) => id)),
      GuestStatus.Sent
    );

    const emails = await Promise.all(
      meetings.map(
        async (found) =>
          await sentEmails(tx, event, found, {
            replyTo: request.sender.email,
            webUrl: request.webUrl,
          })
      )
    );
    await enqueueEmails(tx, emails.flat());

    return await listMeetings(tx, request.eventId, { meetingIds });
  });

// Its guests see their booking as cancelled. The panel is told only if the meeting was sent:
// hosts are not told about drafts.
export const cancelMeeting = async (
  db: Database,
  request: { eventId: string; meetingId: string; replyTo: string }
): Promise<MeetingView> =>
  await db.transaction(async (tx) => {
    const event = await findLockedEvent(tx, request.eventId);
    const found = await findEventMeeting(
      tx,
      request.eventId,
      request.meetingId
    );

    if (found.status === MeetingStatus.Cancelled) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This meeting is already cancelled"
      );
    }

    await setMeetingStatus(tx, found.id, MeetingStatus.Cancelled);
    await setGuestsStatus(
      tx,
      found.guests.map(({ id }) => id),
      GuestStatus.Cancelled
    );

    const time = timeOf(found, event);
    const told = found.guests.map(({ email }) => email);

    if (found.status === MeetingStatus.Sent) {
      told.push(...found.hosts.map(({ email }) => email));
    }

    await enqueueEmails(
      tx,
      told.map((to) =>
        meetingCancelledEmail({
          to,
          replyTo: request.replyTo,
          eventName: event.name,
          time,
        })
      )
    );

    return await findEventMeeting(tx, request.eventId, found.id);
  });

// Takes one guest out of their meeting and sends them a new link to choose again.
export const releaseGuest = async (
  db: Database,
  request: {
    eventId: string;
    guestId: string;
    meetingId: string;
    replyTo: string;
    webUrl: string;
  }
): Promise<void> => {
  await db.transaction(async (tx) => {
    const event = await findLockedEvent(tx, request.eventId);
    const found = await findEventMeeting(
      tx,
      request.eventId,
      request.meetingId
    );
    const guest = found.guests.find(({ id }) => id === request.guestId);

    if (found.status === MeetingStatus.Cancelled || !guest) {
      throw guestNotFound();
    }

    await leaveMeeting(tx, guest.id, request.replyTo);
    await setGuestStatus(tx, guest.id, GuestStatus.Unassigned);

    const token = await rotateGuestToken(tx, guest.id);

    await enqueueEmails(tx, [
      slotReleasedEmail({
        to: guest.email,
        replyTo: request.replyTo,
        eventName: event.name,
        time: timeOf(found, event),
        link: guestLink(request.webUrl, token),
      }),
    ]);
  });
};

// Accepting twice changes nothing and sends nothing.
export const acceptMeeting = async (
  db: Database,
  request: { guestId: string; now: Date }
): Promise<Booking> =>
  await db.transaction(async (tx) => {
    const guest = await findGuest(tx, request.guestId);

    if (!guest) {
      throw guestNotFound();
    }

    const event = await findLockedEvent(tx, guest.eventId);
    const joined = await findGuestMeeting(tx, guest.id);

    if (joined?.status !== MeetingStatus.Sent) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "You have no meeting to accept yet"
      );
    }

    if (joined.acceptedAt === null) {
      const replyTo = await findOrganiserEmail(tx, event.id);

      if (!replyTo) {
        throw new Error(
          `[${MODULE}] Event ${event.id} has no active organiser`
        );
      }

      const found = await findEventMeeting(tx, event.id, joined.meetingId);
      const time = timeOf(found, event);

      await setAccepted(tx, {
        meetingId: joined.meetingId,
        guestId: guest.id,
        acceptedAt: request.now,
      });
      await setGuestStatus(tx, guest.id, GuestStatus.Accepted);
      await enqueueEmails(
        tx,
        [guest.email, ...found.hosts.map(({ email }) => email)].map((to) =>
          meetingConfirmedEmail({ to, replyTo, eventName: event.name, time })
        )
      );
    }

    const booking = await findBooking(tx, guest.id);

    if (!booking) {
      throw guestNotFound();
    }

    return booking;
  });

// Sent meetings still to come are cancelled first, so their guests and panels hear of it;
// then the event goes, its guests' data with it. The emails survive in the job table.
export const deleteEventAndMeetings = async (
  db: Database,
  request: { eventId: string; now: Date; replyTo: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    const event = await findLockedEvent(tx, request.eventId);
    const meetings = await listMeetings(tx, request.eventId, {
      status: MeetingStatus.Sent,
      endsAfter: request.now,
    });
    const told = meetings.flatMap((found) =>
      [...found.guests, ...found.hosts].map(({ email }) =>
        meetingCancelledEmail({
          to: email,
          replyTo: request.replyTo,
          eventName: event.name,
          time: timeOf(found, event),
        })
      )
    );

    await enqueueEmails(tx, told);
    await deleteEvent(tx, request.eventId);
  });
};
