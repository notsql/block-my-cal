import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { Meeting, NewMeeting } from "@bmc/db/schema/meeting";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingCalendarEvent } from "@bmc/db/schema/meeting-calendar-event";
import { meetingGuest } from "@bmc/db/schema/meeting-guest";
import type { NewMeetingHost } from "@bmc/db/schema/meeting-host";
import { meetingHost } from "@bmc/db/schema/meeting-host";
import { meetingTeam } from "@bmc/db/schema/meeting-team";
import { ConnectorKind } from "@bmc/models/connector";
import { MemberStatus } from "@bmc/models/event-member";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";
import type { TimeRange } from "@bmc/models/time-range";
import type { AnyColumn, SQL } from "drizzle-orm";
import { and, EmptyFilter, eq, inArray, sql } from "drizzle-orm";

import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import type { MeetingTime } from "../emails/meeting-time";
import { guestTimesQuery, timesOf } from "../lib/guest-times";
import type { CalendarKind } from "./connection.service";
import { enqueueCalendarSync } from "./connection.service";
import { enqueueEmails } from "./job.service";

// Cancelled meetings just lose the room; any other meeting would silently have none.
export const roomHasLiveMeetings = async (
  db: Database,
  roomId: string
): Promise<boolean> => {
  const found = await db.query.meeting.findFirst({
    where: { roomId, status: { ne: MeetingStatus.Cancelled } },
    columns: { id: true },
  });

  return found !== undefined;
};

export const teamHasMeetings = async (
  db: Database,
  teamId: string
): Promise<boolean> => {
  const found = await db.query.meetingTeam.findFirst({
    where: { teamId },
    columns: { meetingId: true },
  });

  return found !== undefined;
};

// The event's draft and sent meetings with their teams, hosts and guest count, for the engine.
export const listLiveMeetings = async (db: Database, eventId: string) => {
  const meetings = await db.query.meeting.findMany({
    where: { eventId, status: { ne: MeetingStatus.Cancelled } },
    columns: {
      id: true,
      startsAt: true,
      endsAt: true,
      format: true,
      roomId: true,
      teamSetKey: true,
    },
    orderBy: { startsAt: "asc", id: "asc" },
    with: {
      meetingTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      meetingHosts: {
        columns: { memberId: true, createdAt: true },
        orderBy: { memberId: "asc" },
      },
    },
    extras: {
      guestCount: (t, { sql: raw }) =>
        raw<number>`(select count(*)::int from ${meetingGuest} where ${meetingGuest.meetingId} = ${t.id})`,
    },
  });

  return meetings.map(({ meetingTeams, meetingHosts, ...found }) => ({
    ...found,
    teamIds: meetingTeams.map(({ teamId }) => teamId),
    hosts: meetingHosts,
  }));
};

// When each guest of each draft or sent meeting is free, keyed by meeting ID.
export const listChosenTimes = async (
  db: Database,
  eventId: string
): Promise<Map<string, TimeRange[][]>> => {
  const meetings = await db.query.meeting.findMany({
    where: { eventId, status: { ne: MeetingStatus.Cancelled } },
    columns: { id: true },
    with: {
      event: { columns: { slotMinutes: true } },
      meetingGuests: {
        columns: {},
        with: {
          guest: {
            columns: {},
            with: guestTimesQuery,
          },
        },
      },
    },
  });

  return new Map(
    meetings.map(({ event, id, meetingGuests }) => [
      id,
      meetingGuests.map(({ guest }) => timesOf(guest, event)),
    ])
  );
};

// Ends after now, or after the event's earliest live meeting if that is sooner. Raw SQL:
// a filter cannot compare a column with the least of a value and another table's minimum.
const endsAfterEarliestNeeded =
  (eventId: string, now: Date) =>
  (t: { endsAt: AnyColumn }): SQL =>
    sql`${t.endsAt} > least(${now.toISOString()}::timestamptz, (
      select min(${meeting.startsAt}) from ${meeting}
      where ${meeting.eventId} = ${eventId}
        and ${meeting.status} <> ${MeetingStatus.Cancelled}
    ))`;

// The event's hosts' live meetings in other events, earliest first. Only those ending after
// now, or after the event's earliest live meeting if that is sooner, since nothing before
// both can clash. The hosts and the earliest meeting are found in the query itself, so it
// needs no earlier query and goes out in the same round trip as the rest of a snapshot.
export const listBusyElsewhere = async (
  db: Database,
  eventId: string,
  now: Date
): Promise<{ endsAt: Date; startsAt: Date; userId: string }[]> =>
  await db.query.meetingHost.findMany({
    where: {
      meeting: {
        eventId: { ne: eventId },
        status: { ne: MeetingStatus.Cancelled },
      },
      user: {
        eventMembers: { eventId, status: { ne: MemberStatus.Removed } },
      },
      RAW: endsAfterEarliestNeeded(eventId, now),
    },
    columns: { userId: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: "asc" },
  });

export const addMeetingGuests = async (
  db: Database,
  rows: { guestId: string; meetingId: string }[]
): Promise<void> => {
  if (rows.length === 0) {
    return;
  }

  await db.insert(meetingGuest).values(rows);
};

export interface DraftMeetingInsert
  extends Pick<
    NewMeeting,
    "eventId" | "startsAt" | "endsAt" | "format" | "roomId" | "teamSetKey"
  > {
  guestId: string;
  hosts: { memberId: string; userId: string }[];
  id?: string;
  teamIds: string[];
}

// New draft meetings with their teams, hosts and first guests, one insert per table however
// many there are. Ids are made here unless the caller already chose them, so the four inserts
// go in one round trip; inside a transaction they run in this order. Keep them all plain query
// builders: a helper call mixed in would be sent ahead of them.
export const insertDraftMeetings = async (
  db: Database,
  drafts: DraftMeetingInsert[]
): Promise<string[]> => {
  if (drafts.length === 0) {
    return [];
  }

  const rows = drafts.map((draft) => ({
    ...draft,
    meetingId: draft.id ?? newId("mtg"),
  }));
  // No teams is the All team, which has no rows.
  const teams = rows.flatMap(({ meetingId, teamIds }) =>
    teamIds.map((teamId) => ({ meetingId, teamId }))
  );

  await Promise.all([
    db.insert(meeting).values(
      rows.map(({ guestId, hosts, id, meetingId, teamIds, ...values }) => ({
        ...values,
        id: meetingId,
        status: MeetingStatus.Draft,
      }))
    ),
    ...(teams.length === 0 ? [] : [db.insert(meetingTeam).values(teams)]),
    db
      .insert(meetingHost)
      .values(
        rows.flatMap(({ hosts, meetingId, startsAt, endsAt }) =>
          hosts.map((host) => ({ ...host, meetingId, startsAt, endsAt }))
        )
      ),
    db
      .insert(meetingGuest)
      .values(rows.map(({ guestId, meetingId }) => ({ guestId, meetingId }))),
  ]);

  return rows.map(({ meetingId }) => meetingId);
};

// The draft meetings a guest is in.
export const listDraftMeetingIds = async (
  db: Database,
  guestId: string
): Promise<string[]> => {
  const drafts = await db.query.meetingGuest.findMany({
    where: { guestId, meeting: { status: MeetingStatus.Draft } },
    columns: { meetingId: true },
  });

  return drafts.map(({ meetingId }) => meetingId);
};

// Takes the guest out of their draft meeting, deleting it if nobody else is in it, so its
// hosts and room are free again.
export const leaveDraftMeetings = async (
  db: Database,
  guestId: string
): Promise<void> => {
  const left = await db
    .delete(meetingGuest)
    .where(
      and(
        eq(meetingGuest.guestId, guestId),
        sql`${meetingGuest.meetingId} in (select ${meeting.id} from ${meeting} where ${meeting.status} = ${MeetingStatus.Draft})`
      )
    )
    .returning({ meetingId: meetingGuest.meetingId });
  const meetingIds = left.map(({ meetingId }) => meetingId);

  if (meetingIds.length === 0) {
    return;
  }

  await db
    .delete(meeting)
    .where(
      and(
        inArray(meeting.id, meetingIds),
        sql`not exists (select 1 from ${meetingGuest} where ${meetingGuest.meetingId} = ${meeting.id})`
      )
    );
};

export interface MeetingFilter {
  // Only meetings that end after this time.
  endsAfter?: Date;
  // Only meetings this guest is in.
  guestId?: string;
  // Only meetings this member hosts.
  hostMemberId?: string;
  meetingIds?: string[];
  status?: MeetingStatus;
}

// The event's meetings, every status, earliest first.
export const listMeetings = async (
  db: Database,
  eventId: string,
  filter: MeetingFilter = {}
): Promise<MeetingView[]> => {
  const meetings = await db.query.meeting.findMany({
    where: {
      eventId,
      id: filter.meetingIds ? { in: filter.meetingIds } : EmptyFilter,
      meetingHosts: filter.hostMemberId
        ? { memberId: filter.hostMemberId }
        : EmptyFilter,
      meetingGuests: filter.guestId ? { guestId: filter.guestId } : EmptyFilter,
      status: filter.status ?? EmptyFilter,
      endsAt: filter.endsAfter ? { gt: filter.endsAfter } : EmptyFilter,
    },
    columns: {
      id: true,
      eventId: true,
      startsAt: true,
      endsAt: true,
      format: true,
      status: true,
      needsAttention: true,
      sentAt: true,
    },
    orderBy: { startsAt: "asc", id: "asc" },
    with: {
      room: { columns: { id: true, name: true } },
      meetingTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      meetingHosts: {
        columns: { memberId: true },
        orderBy: { memberId: "asc" },
        with: {
          member: {
            columns: { email: true },
            with: { user: { columns: { name: true } } },
          },
        },
      },
      meetingGuests: {
        columns: { acceptedAt: true },
        orderBy: { createdAt: "asc", guestId: "asc" },
        with: { guest: { columns: { id: true, name: true, email: true } } },
      },
    },
  });

  return meetings.map(
    ({ meetingTeams, meetingHosts, meetingGuests, ...found }) => ({
      ...found,
      teamIds: meetingTeams.map(({ teamId }) => teamId),
      hosts: meetingHosts.map(({ memberId, member }) => ({
        memberId,
        email: member.email,
        // Someone yet to accept their invite has no account, so no name.
        name: member.user?.name ?? null,
      })),
      guests: meetingGuests.map(({ acceptedAt, guest }) => ({
        ...guest,
        acceptedAt,
      })),
    })
  );
};

export const markMeetingsSent = async (
  db: Database,
  sent: { meetingIds: string[]; sentAt: Date; sentBy: string }
): Promise<void> => {
  await db
    .update(meeting)
    .set({
      status: MeetingStatus.Sent,
      sentAt: sent.sentAt,
      sentBy: sent.sentBy,
    })
    .where(inArray(meeting.id, sent.meetingIds));
};

export const setMeetingStatus = async (
  db: Database,
  meetingId: string,
  status: MeetingStatus
): Promise<void> => {
  await db.update(meeting).set({ status }).where(eq(meeting.id, meetingId));
};

export const setAccepted = async (
  db: Database,
  accepted: { acceptedAt: Date; guestId: string; meetingId: string }
): Promise<void> => {
  await db
    .update(meetingGuest)
    .set({ acceptedAt: accepted.acceptedAt })
    .where(
      and(
        eq(meetingGuest.meetingId, accepted.meetingId),
        eq(meetingGuest.guestId, accepted.guestId)
      )
    );
};

// Takes the guest out of their meeting. A draft left empty is deleted; a sent meeting left
// empty is cancelled and its panel told. Returns the sent meeting's time and event, so the
// caller can tell the guest; undefined when the guest was in no sent meeting.
export const leaveMeeting = async (
  db: Database,
  guestId: string,
  replyToId: string
): Promise<{ eventName: string; time: MeetingTime } | undefined> => {
  const [joined] = await Promise.all([
    db.query.meetingGuest.findFirst({
      where: { guestId, meeting: { status: MeetingStatus.Sent } },
      columns: { meetingId: true },
      with: {
        meeting: {
          columns: { startsAt: true, endsAt: true },
          with: {
            event: {
              columns: {
                id: true,
                name: true,
                timeZone: true,
              },
            },
            room: { columns: { name: true } },
            meetingHosts: {
              columns: { memberId: true },
              orderBy: { memberId: "asc" },
            },
          },
        },
      },
    }),
    leaveDraftMeetings(db, guestId),
  ]);

  if (!joined) {
    return;
  }

  const left = joined.meeting;

  const notice = {
    eventName: left.event.name,
    time: {
      startsAt: left.startsAt,
      endsAt: left.endsAt,
      timeZone: left.event.timeZone,
      roomName: left.room?.name ?? null,
    },
  };

  // In one round trip: inside a transaction the cancel runs after the delete, so it sees
  // whether anyone is left.
  const [, emptied] = await Promise.all([
    db
      .delete(meetingGuest)
      .where(
        and(
          eq(meetingGuest.guestId, guestId),
          eq(meetingGuest.meetingId, joined.meetingId)
        )
      ),
    db
      .update(meeting)
      .set({ status: MeetingStatus.Cancelled })
      .where(
        and(
          eq(meeting.id, joined.meetingId),
          sql`not exists (select 1 from ${meetingGuest} where ${meetingGuest.meetingId} = ${meeting.id})`
        )
      )
      .returning({ id: meeting.id }),
  ]);

  await enqueueCalendarSync(db, left.event.id, [joined.meetingId]);

  if (emptied.length === 0) {
    return notice;
  }

  await enqueueEmails(
    db,
    left.meetingHosts.map(({ memberId }) => ({
      ...meetingCancelledEmail(notice),
      memberId,
      replyToId,
    }))
  );

  return notice;
};

// The calls made for the event's meetings, by meeting ID.
export const listMeetUrls = async (
  db: Database,
  eventId: string
): Promise<Map<string, string | null>> => {
  const linked = await db.query.meeting.findMany({
    where: { eventId, meetUrl: { isNotNull: true } },
    columns: { id: true, meetUrl: true },
  });

  return new Map(linked.map(({ id, meetUrl }) => [id, meetUrl]));
};

// The event each calendar holds for a meeting, none for a calendar it is not on, and the
// call made for it.
export interface MeetingLinks
  extends Pick<Meeting, "meetUrl" | "videoProvider"> {
  calendarEvents: Partial<Record<ConnectorKind, string>>;
}

const NO_LINKS: MeetingLinks = {
  calendarEvents: {},
  meetUrl: null,
  videoProvider: null,
};

export const findMeetingLinks = async (
  db: Database,
  meetingId: string
): Promise<MeetingLinks> => {
  const found = await db.query.meeting.findFirst({
    where: { id: meetingId },
    columns: { meetUrl: true, videoProvider: true },
    with: { calendarEvents: { columns: { kind: true, eventId: true } } },
  });

  if (!found) {
    return NO_LINKS;
  }

  const { calendarEvents, ...call } = found;

  return {
    ...call,
    calendarEvents: Object.fromEntries(
      calendarEvents.map(({ kind, eventId }) => [kind, eventId])
    ),
  };
};

export const setMeetingLinks = async (
  db: Database,
  meetingId: string,
  links: Partial<Pick<MeetingLinks, "meetUrl" | "videoProvider">>
): Promise<void> => {
  await db.update(meeting).set(links).where(eq(meeting.id, meetingId));
};

// Records the event a calendar holds for the meeting, or, given null, that it holds none.
export const setCalendarEvent = async (
  db: Database,
  request: { eventId: string | null; kind: CalendarKind; meetingId: string }
): Promise<void> => {
  const { eventId, kind, meetingId } = request;

  if (eventId === null) {
    await db
      .delete(meetingCalendarEvent)
      .where(
        and(
          eq(meetingCalendarEvent.meetingId, meetingId),
          eq(meetingCalendarEvent.kind, kind)
        )
      );
    return;
  }

  await db
    .insert(meetingCalendarEvent)
    .values({ meetingId, kind, eventId })
    .onConflictDoUpdate({
      target: [meetingCalendarEvent.meetingId, meetingCalendarEvent.kind],
      set: { eventId },
    });
};

// The Outlook events of the event's meetings still to come, to take off before deleting it.
export const listOutlookEventIds = async (
  db: Database,
  eventId: string,
  endsAfter: Date
): Promise<string[]> => {
  const kind = ConnectorKind.OutlookCalendar;
  const linked = await db.query.meeting.findMany({
    where: { eventId, endsAt: { gt: endsAfter }, calendarEvents: { kind } },
    columns: {},
    with: { calendarEvents: { where: { kind }, columns: { eventId: true } } },
    orderBy: { startsAt: "asc" },
  });

  return linked.flatMap(({ calendarEvents }) =>
    calendarEvents.map((found) => found.eventId)
  );
};

export const updateMeeting = async (
  db: Database,
  meetingId: string,
  values: Pick<NewMeeting, "endsAt" | "needsAttention" | "roomId" | "startsAt">
): Promise<void> => {
  await db.update(meeting).set(values).where(eq(meeting.id, meetingId));
};

// Gives each meeting its room and clears its flag, in one statement.
export const setMeetingRooms = async (
  db: Database,
  rooms: { meetingId: string; roomId: string | null }[]
): Promise<void> => {
  if (rooms.length === 0) {
    return;
  }

  const cases = rooms.map(
    ({ meetingId, roomId }) => sql`when ${meetingId} then ${roomId}`
  );

  await db
    .update(meeting)
    .set({
      roomId: sql`case ${meeting.id} ${sql.join(cases, sql` `)} end`,
      needsAttention: false,
    })
    .where(
      inArray(
        meeting.id,
        rooms.map(({ meetingId }) => meetingId)
      )
    );
};

// Hosts' rows copy the meeting's times, so their busy time follows a move.
export const retimeMeetingHosts = async (
  db: Database,
  meetingId: string,
  range: { endsAt: Date; startsAt: Date }
): Promise<void> => {
  await db
    .update(meetingHost)
    .set(range)
    .where(eq(meetingHost.meetingId, meetingId));
};

// Takes hosts off meetings, across any number of meetings, in one statement.
export const removeMeetingHosts = async (
  db: Database,
  hostings: { meetingId: string; memberId: string }[]
): Promise<void> => {
  if (hostings.length === 0) {
    return;
  }

  const pairs = hostings.map(
    ({ meetingId, memberId }) => sql`(${meetingId}, ${memberId})`
  );

  await db
    .delete(meetingHost)
    .where(
      sql`(${meetingHost.meetingId}, ${meetingHost.memberId}) in (${sql.join(pairs, sql`, `)})`
    );
};

// Hosts' rows copy their meeting's times, so callers pass them in.
export const addMeetingHosts = async (
  db: Database,
  hostings: Pick<
    NewMeetingHost,
    "endsAt" | "meetingId" | "memberId" | "startsAt" | "userId"
  >[]
): Promise<void> => {
  if (hostings.length === 0) {
    return;
  }

  await db.insert(meetingHost).values(hostings);
};

// After a move every guest has to accept the new time.
export const clearAcceptance = async (
  db: Database,
  meetingId: string
): Promise<void> => {
  await db
    .update(meetingGuest)
    .set({ acceptedAt: null })
    .where(eq(meetingGuest.meetingId, meetingId));
};

export const listMeetingIdsNeedingAttention = async (
  db: Database,
  eventId: string
): Promise<string[]> => {
  const flagged = await db.query.meeting.findMany({
    where: {
      eventId,
      needsAttention: true,
      status: { ne: MeetingStatus.Cancelled },
    },
    columns: { id: true },
    orderBy: { startsAt: "asc", id: "asc" },
  });

  return flagged.map(({ id }) => id);
};

export const flagMeetings = async (
  db: Database,
  meetingIds: string[]
): Promise<void> => {
  if (meetingIds.length === 0) {
    return;
  }

  await db
    .update(meeting)
    .set({ needsAttention: true })
    .where(inArray(meeting.id, meetingIds));
};

// The member's draft and sent meetings that have not started.
export const listUpcomingHostedIds = async (
  db: Database,
  memberId: string,
  from: Date
): Promise<string[]> => {
  const hosted = await db.query.meetingHost.findMany({
    where: {
      memberId,
      meeting: {
        status: { ne: MeetingStatus.Cancelled },
        startsAt: { gte: from },
      },
    },
    columns: { meetingId: true },
  });

  return hosted.map(({ meetingId }) => meetingId);
};

export const removeHostFromMeetings = async (
  db: Database,
  memberId: string,
  meetingIds: string[]
): Promise<void> => {
  if (meetingIds.length === 0) {
    return;
  }

  await db
    .delete(meetingHost)
    .where(
      and(
        eq(meetingHost.memberId, memberId),
        inArray(meetingHost.meetingId, meetingIds)
      )
    );
};
