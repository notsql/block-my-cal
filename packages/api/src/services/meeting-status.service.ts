import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { ConnectorKind } from "@bmc/models/connector";
import type { Booking } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";

import { isCallPending } from "../connectors/video/video.service";
import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import { meetingConfirmedEmail } from "../emails/meeting-confirmed";
import { meetingScheduledEmail } from "../emails/meeting-scheduled";
import { meetingSentEmail } from "../emails/meeting-sent";
import type { MeetingTime } from "../emails/meeting-time";
import { slotReleasedEmail } from "../emails/slot-released";
import { moduleError } from "../lib/errors";
import { joinUrlOf } from "../lib/join-url";
import {
  calendarsOf,
  enqueueCalendarSync,
  listConnectionLinks,
  listLinkedAccounts,
} from "./connection.service";
import {
  deleteEvent,
  eventNotFound,
  findEvent,
  lockEvent,
} from "./event.service";
import { findOrganiserId } from "./event-member.service";
import {
  findBooking,
  findGuest,
  guestLink,
  guestNotFound,
  issueGuestTokens,
  listUninvitedGuestIds,
  rotateGuestToken,
  setGuestStatus,
  setGuestsStatus,
  storeGuestTokens,
} from "./guest.service";
import type { QueuedEmail, Recipient } from "./job.service";
import {
  enqueueCalendarRemoval,
  enqueueEmails,
  enqueueOutlookRemoval,
  enqueueVideoJobs,
} from "./job.service";
import {
  findMeetingLinks,
  leaveMeeting,
  listMeetings,
  listOutlookEventIds,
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

// The read is sent behind the lock in one round trip, and runs once the lock is held. Reads a
// caller starts right after it go in the same round trip.
const findLockedEvent = async (
  db: Database,
  eventId: string
): Promise<Event> => {
  const [, found] = await Promise.all([
    lockEvent(db, eventId),
    findEvent(db, eventId),
  ]);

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

// Each guest given a token gets a new link to accept with. Each host is told they are on the
// panel, unless they were when the meeting was first sent.
const sentEmails = (
  event: Event,
  found: MeetingView,
  sent: { replyToId: string; tokens: Map<string, string>; webUrl: string }
): QueuedEmail[] => {
  const time = timeOf(found, event);

  const toGuests = found.guests.flatMap(({ id }) => {
    const token = sent.tokens.get(id);

    if (token === undefined) {
      return [];
    }

    return [
      {
        ...meetingSentEmail({
          eventName: event.name,
          time,
          link: guestLink(sent.webUrl, token),
        }),
        guestId: id,
        replyToId: sent.replyToId,
      },
    ];
  });

  if (found.status === MeetingStatus.Sent) {
    return toGuests;
  }

  const toHosts = found.hosts.map(({ memberId }) => ({
    ...meetingScheduledEmail({
      eventName: event.name,
      time,
      guestNames: found.guests.map(({ name }) => name),
    }),
    memberId,
    replyToId: sent.replyToId,
  }));

  return [...toGuests, ...toHosts];
};

// A draft goes to everyone in it. A sent meeting goes only to guests who joined it since.
export const sendMeetings = async (
  db: Database,
  request: {
    eventId: string;
    meetingIds: string[];
    now: Date;
    sender: { memberId: string; userId: string };
    webUrl: string;
  }
): Promise<MeetingView[]> =>
  await db.transaction(async (tx) => {
    const meetingIds = [...new Set(request.meetingIds)];
    const [event, meetings, uninvited] = await Promise.all([
      findLockedEvent(tx, request.eventId),
      listMeetings(tx, request.eventId, { meetingIds }),
      listUninvitedGuestIds(tx, meetingIds),
    ]);

    if (meetings.length !== meetingIds.length) {
      throw meetingNotFound();
    }

    const canSend = ({ guests, status }: MeetingView): boolean =>
      status === MeetingStatus.Draft ||
      (status === MeetingStatus.Sent &&
        guests.some(({ id }) => uninvited.has(id)));

    if (!meetings.every(canSend)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Only drafts, and sent meetings with a guest still to invite, can be sent"
      );
    }

    if (meetings.some(({ needsAttention }) => needsAttention)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Fix the meetings that need attention before sending them"
      );
    }

    const draftIds = meetings
      .filter(({ status }) => status === MeetingStatus.Draft)
      .map(({ id }) => id);
    const guestIds = meetings.flatMap(({ guests, status }) =>
      guests
        .map(({ id }) => id)
        .filter((id) => status === MeetingStatus.Draft || uninvited.has(id))
    );

    // Hashed before the writes, so the new links and the emails carrying them go in the
    // same round trip.
    const issued = await issueGuestTokens(guestIds);
    const tokens = new Map(
      issued.map(({ guestId, token }) => [guestId, token])
    );

    await Promise.all([
      markMeetingsSent(tx, {
        meetingIds: draftIds,
        sentAt: request.now,
        sentBy: request.sender.userId,
      }),
      setGuestsStatus(tx, guestIds, GuestStatus.Sent),
      storeGuestTokens(tx, issued),
      enqueueEmails(
        tx,
        meetings.flatMap((found) =>
          sentEmails(event, found, {
            replyToId: request.sender.memberId,
            webUrl: request.webUrl,
            tokens,
          })
        )
      ),
    ]);

    return meetings.map((found) =>
      found.status === MeetingStatus.Sent
        ? found
        : { ...found, status: MeetingStatus.Sent, sentAt: request.now }
    );
  });

// Its guests see their booking as cancelled. The panel is told only if the meeting was sent:
// hosts are not told about drafts.
export const cancelMeeting = async (
  db: Database,
  request: { eventId: string; meetingId: string; replyToId: string }
): Promise<MeetingView> =>
  await db.transaction(async (tx) => {
    const [event, [found]] = await Promise.all([
      findLockedEvent(tx, request.eventId),
      listMeetings(tx, request.eventId, { meetingIds: [request.meetingId] }),
    ]);

    if (!found) {
      throw meetingNotFound();
    }

    if (found.status === MeetingStatus.Cancelled) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This meeting is already cancelled"
      );
    }

    const time = timeOf(found, event);
    const told: Recipient[] = found.guests.map(({ id }) => ({ guestId: id }));

    if (found.status === MeetingStatus.Sent) {
      told.push(...found.hosts.map(({ memberId }) => ({ memberId })));
    }

    // Sent in one round trip, in this order, so the re-read sees the writes.
    const [, , , , cancelled] = await Promise.all([
      setMeetingStatus(tx, found.id, MeetingStatus.Cancelled),
      enqueueCalendarSync(tx, event.id, [found.id]),
      setGuestsStatus(
        tx,
        found.guests.map(({ id }) => id),
        GuestStatus.Cancelled
      ),
      enqueueEmails(
        tx,
        told.map((who) => ({
          ...meetingCancelledEmail({ eventName: event.name, time }),
          ...who,
          replyToId: request.replyToId,
        }))
      ),
      findEventMeeting(tx, request.eventId, found.id),
    ]);

    return cancelled;
  });

// Takes one guest out of their meeting and sends them a new link to choose again.
export const releaseGuest = async (
  db: Database,
  request: {
    eventId: string;
    guestId: string;
    meetingId: string;
    replyToId: string;
    webUrl: string;
  }
): Promise<void> => {
  await db.transaction(async (tx) => {
    const [event, [found]] = await Promise.all([
      findLockedEvent(tx, request.eventId),
      listMeetings(tx, request.eventId, { meetingIds: [request.meetingId] }),
    ]);

    if (!found) {
      throw meetingNotFound();
    }

    const guest = found.guests.find(({ id }) => id === request.guestId);

    if (found.status === MeetingStatus.Cancelled || !guest) {
      throw guestNotFound();
    }

    const [, , token] = await Promise.all([
      leaveMeeting(tx, guest.id, request.replyToId),
      setGuestStatus(tx, guest.id, GuestStatus.Unassigned),
      rotateGuestToken(tx, guest.id),
    ]);

    await enqueueEmails(tx, [
      {
        ...slotReleasedEmail({
          eventName: event.name,
          time: timeOf(found, event),
          link: guestLink(request.webUrl, token),
        }),
        guestId: guest.id,
        replyToId: request.replyToId,
      },
    ]);
  });
};

// With a linked calendar, Google's invite tells the guest and panel; otherwise an email does.
// Emails "meeting confirmed" to everyone given, for when no calendar invite will reach them.
export const enqueueConfirmations = async (
  db: Database,
  confirmed: {
    event: Event;
    found: MeetingView;
    replyToId: string;
    to: Recipient[];
  }
): Promise<void> => {
  const { event, found } = confirmed;
  const { meetUrl } = await findMeetingLinks(db, found.id);
  const joinUrl = joinUrlOf(event, { format: found.format, meetUrl });

  await enqueueEmails(
    db,
    confirmed.to.map((who) => ({
      ...meetingConfirmedEmail({
        eventName: event.name,
        time: timeOf(found, event),
        joinUrl,
      }),
      ...who,
      replyToId: confirmed.replyToId,
    }))
  );
};

// The calendar that invites people confirms by doing so; without one, or while it refuses its
// link, the guest and panel are emailed, once the call they join is made.
const confirmAccepted = async (
  db: Database,
  accepted: {
    event: Event;
    found: MeetingView;
    guestId: string;
    replyToId: string;
  }
): Promise<void> => {
  const { event, found } = accepted;

  const to: Recipient[] = [
    { guestId: accepted.guestId },
    ...found.hosts.map(({ memberId }) => ({ memberId })),
  ];

  const [, links, { meetUrl }] = await Promise.all([
    enqueueCalendarSync(db, event.id, [found.id]),
    listConnectionLinks(db, event.id),
    findMeetingLinks(db, found.id),
  ]);
  const [inviting] = calendarsOf(links);

  if (inviting && inviting.brokenAt === null) {
    return;
  }

  if (isCallPending(event, { format: found.format, meetUrl }, links)) {
    await enqueueVideoJobs(db, {
      confirm: to,
      eventId: event.id,
      meetingIds: [found.id],
    });
    return;
  }

  await enqueueConfirmations(db, {
    event,
    found,
    replyToId: accepted.replyToId,
    to,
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

    const [event, [found], replyToId] = await Promise.all([
      findLockedEvent(tx, guest.eventId),
      listMeetings(tx, guest.eventId, {
        guestId: guest.id,
        status: MeetingStatus.Sent,
      }),
      findOrganiserId(tx, guest.eventId),
    ]);
    const joined = found?.guests.find(({ id }) => id === guest.id);

    if (!(found && joined)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "You have no meeting to accept yet"
      );
    }

    if (joined.acceptedAt === null && !replyToId) {
      throw new Error(`[${MODULE}] Event ${event.id} has no active organiser`);
    }

    // Sent in one round trip, in this order, so the booking read sees the writes.
    const writes =
      joined.acceptedAt === null && replyToId
        ? [
            setAccepted(tx, {
              meetingId: found.id,
              guestId: guest.id,
              acceptedAt: request.now,
            }),
            setGuestStatus(tx, guest.id, GuestStatus.Accepted),
            confirmAccepted(tx, {
              event,
              found,
              guestId: guest.id,
              replyToId,
            }),
          ]
        : [];
    const [, booking] = await Promise.all([
      Promise.all(writes),
      findBooking(tx, guest.id),
    ]);

    if (!booking) {
      throw guestNotFound();
    }

    return booking;
  });

// Sent meetings still to come are cancelled first, so their guests and panels hear of it;
// then the event goes, everybody's rows with it, so these emails hold addresses, not IDs.
export const deleteEventAndMeetings = async (
  db: Database,
  request: { eventId: string; now: Date; replyTo: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    const [event, meetings, accounts, onOutlook] = await Promise.all([
      findLockedEvent(tx, request.eventId),
      listMeetings(tx, request.eventId, {
        status: MeetingStatus.Sent,
        endsAfter: request.now,
      }),
      listLinkedAccounts(tx, request.eventId),
      listOutlookEventIds(tx, request.eventId, request.now),
    ]);
    const accountOf = (kind: ConnectorKind): string | null =>
      accounts.find((link) => link.kind === kind)?.accountId ?? null;
    const told = meetings.flatMap((found) =>
      [...found.guests, ...found.hosts].map(({ email }) => ({
        ...meetingCancelledEmail({
          eventName: event.name,
          time: timeOf(found, event),
        }),
        to: email,
        replyTo: request.replyTo,
      }))
    );

    await Promise.all([
      enqueueEmails(tx, told),
      enqueueCalendarRemoval(
        tx,
        accountOf(ConnectorKind.GoogleCalendar),
        meetings.map(({ id }) => id)
      ),
      enqueueOutlookRemoval(
        tx,
        accountOf(ConnectorKind.OutlookCalendar),
        onOutlook
      ),
      deleteEvent(tx, request.eventId),
    ]);
  });
};
