import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";
import { z } from "zod";

import type {
  CalendarKind,
  ConnectionLink,
} from "../../services/connection.service";
import {
  calendarsOf,
  enqueueCalendarSync,
  linkConnection,
  listConnectionLinks,
} from "../../services/connection.service";
import { findEvent } from "../../services/event.service";
import { findOrganiserId } from "../../services/event-member.service";
import type { MeetingLinks } from "../../services/meeting.service";
import { findMeetingLinks, listMeetings } from "../../services/meeting.service";
import { enqueueConfirmations } from "../../services/meeting-status.service";

// What Google Calendar and Outlook have in common around their syncs, which stay their own.

export const calendarSyncPayload = z.object({
  alone: z.boolean().default(false),
  eventId: z.string(),
  meetingId: z.string(),
});
export type CalendarSync = z.infer<typeof calendarSyncPayload>;

interface CalendarState {
  connections: ConnectionLink[];
  event: Event;
  found: MeetingView | undefined;
  linked: ConnectionLink;
  links: MeetingLinks;
}

// What a sync works from, in one round trip; undefined once the event or its link is gone.
export const readCalendarState = async (
  db: Database,
  kind: CalendarKind,
  { eventId, meetingId }: CalendarSync
): Promise<CalendarState | undefined> => {
  const [event, [found], links, connections] = await Promise.all([
    findEvent(db, eventId),
    listMeetings(db, eventId, { meetingIds: [meetingId] }),
    findMeetingLinks(db, meetingId),
    listConnectionLinks(db, eventId),
  ]);
  const linked = connections.find((link) => link.kind === kind);

  if (!(event && linked)) {
    return;
  }

  return { connections, event, found, linked, links };
};

// A calendar refusing a meeting that never reached it would leave its accepted guests
// unconfirmed, so they and the panel are emailed instead, unless the other calendar does the
// inviting. Only the refusal that breaks the link emails; retries while it stays broken do not.
export const confirmByEmail = async (
  db: Database,
  kind: CalendarKind,
  request: { connections: ConnectionLink[]; event: Event; found: MeetingView }
): Promise<void> => {
  const { connections, event, found } = request;
  const [inviting] = calendarsOf(connections);

  if (inviting?.kind !== kind) {
    return;
  }

  const replyToId = await findOrganiserId(db, event.id);

  if (!replyToId) {
    return;
  }

  await enqueueConfirmations(db, {
    event,
    found,
    replyToId,
    to: [
      ...found.guests
        .filter(({ acceptedAt }) => acceptedAt)
        .map(({ id }) => ({ guestId: id })),
      ...found.hosts.map(({ memberId }) => ({ memberId })),
    ],
  });
};

// Linking puts the event's sent meetings still to come on the calendar, so linking late,
// or again after the service refused access, misses none.
export const linkCalendar = async (
  db: Database,
  kind: CalendarKind,
  request: { eventId: string; now: Date; userId: string }
): Promise<void> =>
  await db.transaction(async (tx) => {
    await linkConnection(tx, {
      eventId: request.eventId,
      kind,
      userId: request.userId,
      settings: {},
    });
    const meetings = await listMeetings(tx, request.eventId, {
      status: MeetingStatus.Sent,
      endsAfter: request.now,
    });

    await enqueueCalendarSync(
      tx,
      request.eventId,
      meetings.map(({ id }) => id),
      [kind]
    );
  });
