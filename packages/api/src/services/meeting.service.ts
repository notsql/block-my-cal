import type { Database } from "@bmc/db";
import type { NewMeeting } from "@bmc/db/schema/meeting";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingGuest } from "@bmc/db/schema/meeting-guest";
import { meetingHost } from "@bmc/db/schema/meeting-host";
import { meetingTeam } from "@bmc/db/schema/meeting-team";
import type { MeetingView } from "@bmc/models/meeting";
import { MeetingStatus } from "@bmc/models/meeting";
import { and, EmptyFilter, eq, inArray, sql } from "drizzle-orm";

import { meetingCancelledEmail } from "../emails/meeting-cancelled";
import type { MeetingTime } from "../emails/meeting-time";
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
      meetingGuests: { columns: { guestId: true } },
    },
  });

  return meetings.map(
    ({ meetingTeams, meetingHosts, meetingGuests, ...found }) => ({
      ...found,
      teamIds: meetingTeams.map(({ teamId }) => teamId),
      hosts: meetingHosts,
      guestCount: meetingGuests.length,
    })
  );
};

// These users' live meetings in other events, earliest first.
export const listBusyElsewhere = async (
  db: Database,
  eventId: string,
  userIds: string[]
): Promise<{ endsAt: Date; startsAt: Date; userId: string }[]> => {
  if (userIds.length === 0) {
    return [];
  }

  return await db.query.meetingHost.findMany({
    where: {
      userId: { in: userIds },
      meeting: {
        eventId: { ne: eventId },
        status: { ne: MeetingStatus.Cancelled },
      },
    },
    columns: { userId: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: "asc" },
  });
};

export const addMeetingGuest = async (
  db: Database,
  meetingId: string,
  guestId: string
): Promise<void> => {
  await db.insert(meetingGuest).values({ meetingId, guestId });
};

// A new draft meeting with its teams, hosts and first guest.
export const insertDraftMeeting = async (
  db: Database,
  draft: Pick<
    NewMeeting,
    "eventId" | "startsAt" | "endsAt" | "format" | "roomId" | "teamSetKey"
  > & {
    guestId: string;
    hosts: { memberId: string; userId: string }[];
    teamIds: string[];
  }
): Promise<string> => {
  const { guestId, hosts, teamIds, ...values } = draft;
  const [created] = await db
    .insert(meeting)
    .values({ ...values, status: MeetingStatus.Draft })
    .returning({ id: meeting.id });

  if (!created) {
    throw new Error("[meeting] Draft meeting insert returned no row");
  }

  await db
    .insert(meetingTeam)
    .values(teamIds.map((teamId) => ({ meetingId: created.id, teamId })));
  await db.insert(meetingHost).values(
    hosts.map((host) => ({
      ...host,
      meetingId: created.id,
      startsAt: draft.startsAt,
      endsAt: draft.endsAt,
    }))
  );
  await addMeetingGuest(db, created.id, guestId);

  return created.id;
};

// Takes the guest out of their draft meeting, deleting it if nobody else is in it, so its
// hosts and room are free again.
export const leaveDraftMeetings = async (
  db: Database,
  guestId: string
): Promise<void> => {
  const joined = await db.query.meetingGuest.findMany({
    where: { guestId, meeting: { status: MeetingStatus.Draft } },
    columns: { meetingId: true },
  });
  const meetingIds = joined.map(({ meetingId }) => meetingId);

  if (meetingIds.length === 0) {
    return;
  }

  await db
    .delete(meetingGuest)
    .where(
      and(
        eq(meetingGuest.guestId, guestId),
        inArray(meetingGuest.meetingId, meetingIds)
      )
    );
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
        with: { member: { columns: { email: true } } },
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

// The guest's draft or sent meeting, with whether they have accepted it.
export const findGuestMeeting = async (
  db: Database,
  guestId: string
): Promise<
  | { acceptedAt: Date | null; meetingId: string; status: MeetingStatus }
  | undefined
> => {
  const joined = await db.query.meetingGuest.findFirst({
    where: { guestId, meeting: { status: { ne: MeetingStatus.Cancelled } } },
    columns: { meetingId: true, acceptedAt: true },
    with: { meeting: { columns: { status: true } } },
  });

  if (!joined) {
    return;
  }

  return {
    meetingId: joined.meetingId,
    acceptedAt: joined.acceptedAt,
    status: joined.meeting.status,
  };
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
  replyTo: string
): Promise<{ eventName: string; time: MeetingTime } | undefined> => {
  const joined = await db.query.meetingGuest.findFirst({
    where: { guestId, meeting: { status: MeetingStatus.Sent } },
    columns: { meetingId: true },
    with: {
      meeting: {
        columns: { startsAt: true, endsAt: true },
        with: {
          event: { columns: { name: true, timeZone: true } },
          room: { columns: { name: true } },
          meetingHosts: {
            columns: {},
            orderBy: { memberId: "asc" },
            with: { member: { columns: { email: true } } },
          },
        },
      },
    },
  });

  await leaveDraftMeetings(db, guestId);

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

  await db
    .delete(meetingGuest)
    .where(
      and(
        eq(meetingGuest.guestId, guestId),
        eq(meetingGuest.meetingId, joined.meetingId)
      )
    );

  const remaining = await db.query.meetingGuest.findFirst({
    where: { meetingId: joined.meetingId },
    columns: { guestId: true },
  });

  if (remaining) {
    return notice;
  }

  await setMeetingStatus(db, joined.meetingId, MeetingStatus.Cancelled);
  await enqueueEmails(
    db,
    left.meetingHosts.map(({ member }) =>
      meetingCancelledEmail({ ...notice, to: member.email, replyTo })
    )
  );

  return notice;
};

export const updateMeeting = async (
  db: Database,
  meetingId: string,
  values: Pick<NewMeeting, "endsAt" | "needsAttention" | "roomId" | "startsAt">
): Promise<void> => {
  await db.update(meeting).set(values).where(eq(meeting.id, meetingId));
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

export const removeMeetingHosts = async (
  db: Database,
  meetingId: string,
  memberIds: string[]
): Promise<void> => {
  if (memberIds.length === 0) {
    return;
  }

  await db
    .delete(meetingHost)
    .where(
      and(
        eq(meetingHost.meetingId, meetingId),
        inArray(meetingHost.memberId, memberIds)
      )
    );
};

export const addMeetingHosts = async (
  db: Database,
  meetingId: string,
  added: {
    endsAt: Date;
    hosts: { memberId: string; userId: string }[];
    startsAt: Date;
  }
): Promise<void> => {
  if (added.hosts.length === 0) {
    return;
  }

  await db.insert(meetingHost).values(
    added.hosts.map((host) => ({
      ...host,
      meetingId,
      startsAt: added.startsAt,
      endsAt: added.endsAt,
    }))
  );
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
