import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { AuthProvider, MICROSOFT_TEAMS_SCOPE } from "@bmc/models/auth";
import { ConnectorKind, connectors } from "@bmc/models/connector";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingFormat, MeetingStatus } from "@bmc/models/meeting";
import type { EventVideo } from "@bmc/models/video";
import { VideoProvider } from "@bmc/models/video";
import { eq } from "drizzle-orm";

import { moduleError } from "../../lib/errors";
import { joinUrlOf } from "../../lib/join-url";
import {
  findLinkedAccount,
  isPersonalMicrosoft,
} from "../../services/account.service";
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
import { getEvent, lockEvent } from "../../services/event.service";
import type { MeetingLinks } from "../../services/meeting.service";
import { listMeetings } from "../../services/meeting.service";

// Where an event's online meetings happen. Google Meet and Microsoft Teams are connected on
// their own, apart from the calendars, which only say where meetings appear.

const MODULE = "video";

export type VideoKind =
  | typeof ConnectorKind.GoogleMeet
  | typeof ConnectorKind.MicrosoftTeams;

const VIDEO_OF = {
  [ConnectorKind.GoogleMeet]: VideoProvider.GoogleMeet,
  [ConnectorKind.MicrosoftTeams]: VideoProvider.MicrosoftTeams,
} as const satisfies Record<VideoKind, VideoProvider>;

// The connector a kind of call needs, or undefined when it needs none.
export const videoKindFor = (video: VideoProvider): VideoKind | undefined => {
  if (video === VideoProvider.GoogleMeet) {
    return ConnectorKind.GoogleMeet;
  }

  if (video === VideoProvider.MicrosoftTeams) {
    return ConnectorKind.MicrosoftTeams;
  }
};

// An event with Google Calendar and no Google Meet connected still gets the Meet links the
// calendar makes with its own events, as events did before Meet could be connected.
const calendarMakesCalls = (
  video: VideoProvider,
  links: ConnectionLink[]
): boolean =>
  video === VideoProvider.GoogleMeet &&
  !links.some(({ kind }) => kind === ConnectorKind.GoogleMeet) &&
  links.some(({ kind }) => kind === ConnectorKind.GoogleCalendar);

// True while the connected service has yet to make this meeting's call, and still can.
export const isCallPending = (
  event_: Event,
  meeting: { format: MeetingFormat; meetUrl: string | null },
  links: ConnectionLink[]
): boolean => {
  const needed = videoKindFor(event_.video);

  return (
    meeting.format === MeetingFormat.Online &&
    meeting.meetUrl === null &&
    links.some(({ brokenAt, kind }) => kind === needed && brokenAt === null)
  );
};

export interface CalendarPlan {
  // Only the inviting calendar names anyone, so nobody is invited twice.
  attendees: string[];
  // Google Calendar adds a Meet link of its own, which goes on the meeting.
  makesCall: boolean;
  // Where everyone joins, or the room.
  place: string | null;
  // The call is still to be made, so the invite would go out without a link.
  waits: boolean;
}

export const planCalendar = (
  kind: CalendarKind,
  request: {
    // Goes ahead even if the call has not been made.
    alone: boolean;
    connections: ConnectionLink[];
    event: Event;
    found: MeetingView;
    links: MeetingLinks;
  }
): CalendarPlan => {
  const { connections, found, links } = request;
  const meeting = { format: found.format, meetUrl: links.meetUrl };
  const onCalendar = links.calendarEvents[kind] ?? null;
  const calendarCall =
    links.meetUrl === null
      ? calendarMakesCalls(request.event.video, connections)
      : links.videoProvider === null;
  const makesCall =
    kind === ConnectorKind.GoogleCalendar &&
    found.format === MeetingFormat.Online &&
    calendarCall;
  const invites = calendarsOf(connections)[0]?.kind === kind;
  const people = [...found.hosts, ...found.guests].map(({ email }) => email);
  const joinUrl = makesCall ? null : joinUrlOf(request.event, meeting);

  return {
    attendees: invites ? [...new Set(people)] : [],
    makesCall,
    place: joinUrl ?? found.room?.name ?? null,
    waits:
      !request.alone &&
      onCalendar === null &&
      isCallPending(request.event, meeting, connections),
  };
};

const listUpcoming = async (
  db: Database,
  eventId: string,
  now: Date
): Promise<string[]> => {
  const meetings = await listMeetings(db, eventId, {
    status: MeetingStatus.Sent,
    endsAfter: now,
  });

  return meetings.map(({ id }) => id);
};

// Microsoft makes Teams calls only for work and school accounts, and would refuse each one.
const refusePersonalAccount = async (
  db: Database,
  userId: string
): Promise<void> => {
  const account = await findLinkedAccount(db, userId, {
    provider: AuthProvider.Microsoft,
    scope: MICROSOFT_TEAMS_SCOPE,
  });

  if (account && (await isPersonalMicrosoft(db, account.id))) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "Microsoft Teams needs a work or school account"
    );
  }
};

// Connecting a service moves the event onto it; connecting it again, as after it refused
// access, leaves the choice alone. Meetings still to come get the calls they lack.
export const linkEventVideo = async (
  db: Database,
  request: { eventId: string; kind: VideoKind; now: Date; userId: string }
): Promise<void> => {
  const { eventId, kind, userId } = request;

  if (kind === ConnectorKind.MicrosoftTeams) {
    await refusePersonalAccount(db, userId);
  }

  await db.transaction(async (tx) => {
    const links = await listConnectionLinks(tx, eventId);

    await linkConnection(tx, { eventId, kind, userId, settings: {} });

    if (!links.some((link) => link.kind === kind)) {
      await tx
        .update(event)
        .set({ video: VIDEO_OF[kind], videoUrl: null })
        .where(eq(event.id, eventId));
    }

    await enqueueCalendarSync(
      tx,
      eventId,
      await listUpcoming(tx, eventId, request.now)
    );
  });
};

// Meetings still to come follow the change, except that a link already made for one stays.
export const updateEventVideo = async (
  db: Database,
  request: EventVideo & { eventId: string; now: Date }
): Promise<void> => {
  const { eventId, video, videoUrl } = request;

  await db.transaction(async (tx) => {
    const [, current, links] = await Promise.all([
      lockEvent(tx, eventId),
      getEvent(tx, eventId),
      listConnectionLinks(tx, eventId),
    ]);
    const needed = videoKindFor(video);
    const possible =
      needed === undefined ||
      links.some(({ kind }) => kind === needed) ||
      calendarMakesCalls(video, links);

    if (!possible) {
      throw moduleError(
        MODULE,
        "BAD_REQUEST",
        `Connect ${connectors[needed].title} first`
      );
    }

    if (current.video === video && current.videoUrl === videoUrl) {
      return;
    }

    await tx
      .update(event)
      .set({ video, videoUrl })
      .where(eq(event.id, eventId));
    await enqueueCalendarSync(
      tx,
      eventId,
      await listUpcoming(tx, eventId, request.now)
    );
  });
};
