import type { Database } from "@bmc/db";
import type { NewMeeting } from "@bmc/db/schema/meeting";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingGuest } from "@bmc/db/schema/meeting-guest";
import { meetingHost } from "@bmc/db/schema/meeting-host";
import { meetingTeam } from "@bmc/db/schema/meeting-team";
import { MeetingStatus } from "@bmc/models/meeting";
import { and, eq, inArray, sql } from "drizzle-orm";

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
