import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingHost } from "@bmc/db/schema/meeting-host";
import { memberTeam } from "@bmc/db/schema/member-team";
import type { ListedMember, MemberView } from "@bmc/models/event-member";
import { MemberRole, MemberStatus } from "@bmc/models/event-member";
import { MeetingStatus } from "@bmc/models/meeting";
import { and, count, eq, inArray, ne, sql } from "drizzle-orm";

import { memberInvitationEmail } from "../emails/member-invitation";
import { moduleError } from "../lib/errors";
import { hashToken, newToken } from "../lib/token";
import { unlinkUserConnections } from "./connection.service";
import { eventNotFound, findEventName, lockEvent } from "./event.service";
import { enqueueEmail } from "./job.service";
import { countEventTeams } from "./team.service";

const MODULE = "eventMember";

interface Inviter {
  name: string;
}

// With the event, so a procedure that shows it needs no second query.
export const findActiveMember = async (
  db: Database,
  eventId: string,
  userId: string
): Promise<(EventMember & { event: Event }) | undefined> =>
  await db.query.eventMember.findFirst({
    where: { eventId, userId, status: MemberStatus.Active },
    with: { event: true },
  });

// Removed members are history, so lookups by ID skip them. Invited members count.
export const findCurrentMember = async (
  db: Database,
  eventId: string,
  memberId: string
): Promise<EventMember | undefined> =>
  await db.query.eventMember.findFirst({
    where: { id: memberId, eventId, status: { ne: MemberStatus.Removed } },
  });

export const findInvitedMember = async (
  db: Database,
  tokenHash: string
): Promise<EventMember | undefined> =>
  await db.query.eventMember.findFirst({
    where: { inviteTokenHash: tokenHash, status: MemberStatus.Invited },
  });

export const listMembers = async (
  db: Database,
  eventId: string
): Promise<ListedMember[]> => {
  const members = await db.query.eventMember.findMany({
    where: { eventId, status: { ne: MemberStatus.Removed } },
    columns: { inviteTokenHash: false, createdAt: false, updatedAt: false },
    with: {
      memberTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      user: { columns: { name: true } },
    },
    orderBy: { createdAt: "asc", id: "asc" },
  });

  return members.map(({ memberTeams, user, ...member }) => ({
    ...member,
    // Someone yet to accept their invite has no account, so no name.
    name: user?.name ?? null,
    teamIds: memberTeams.map(({ teamId }) => teamId),
  }));
};

// Each active member's draft and sent meetings, for the dashboard. An aggregate, so a
// select with GROUP BY; the left joins keep members with no meetings, counted as 0.
export const listHostLoads = async (
  db: Database,
  eventId: string
): Promise<{ email: string; meetingCount: number; memberId: string }[]> =>
  await db
    .select({
      memberId: eventMember.id,
      email: eventMember.email,
      meetingCount: count(meeting.id),
    })
    .from(eventMember)
    .leftJoin(meetingHost, eq(meetingHost.memberId, eventMember.id))
    .leftJoin(
      meeting,
      and(
        eq(meeting.id, meetingHost.meetingId),
        ne(meeting.status, MeetingStatus.Cancelled)
      )
    )
    .where(
      and(
        eq(eventMember.eventId, eventId),
        eq(eventMember.status, MemberStatus.Active)
      )
    )
    .groupBy(eventMember.id)
    .orderBy(eventMember.email, eventMember.id);

export const listMemberTeamIds = async (
  db: Database,
  memberId: string
): Promise<string[]> => {
  const rows = await db.query.memberTeam.findMany({
    where: { memberId },
    columns: { teamId: true },
    orderBy: { teamId: "asc" },
  });

  return rows.map(({ teamId }) => teamId);
};

// One statement: a new email inserts, a removed member is invited again on their row,
// and anyone else already on the event updates nothing, so nothing comes back.
export const upsertInvitedMember = async (
  db: Database,
  invite: {
    email: string;
    eventId: string;
    inviteTokenHash: string;
    role: MemberRole;
  }
): Promise<EventMember | undefined> => {
  const invited = {
    role: invite.role,
    status: MemberStatus.Invited,
    userId: null,
    allTeams: false,
    inviteTokenHash: invite.inviteTokenHash,
  };
  const [row] = await db
    .insert(eventMember)
    .values({ ...invited, eventId: invite.eventId, email: invite.email })
    .onConflictDoUpdate({
      target: [eventMember.eventId, eventMember.email],
      set: invited,
      setWhere: eq(eventMember.status, MemberStatus.Removed),
    })
    .returning();

  return row;
};

// Only an invited member of the event gets a new token.
export const setInviteToken = async (
  db: Database,
  change: { eventId: string; inviteTokenHash: string; memberId: string }
): Promise<EventMember | undefined> => {
  const [row] = await db
    .update(eventMember)
    .set({ inviteTokenHash: change.inviteTokenHash })
    .where(
      and(
        eq(eventMember.id, change.memberId),
        eq(eventMember.eventId, change.eventId),
        eq(eventMember.status, MemberStatus.Invited)
      )
    )
    .returning();

  return row;
};

// Guarded on the invitation itself, so a member removed or re-invited since the token was
// looked up is never made active. Undefined when no invitation matches.
export const activateMember = async (
  db: Database,
  accept: { email: string; tokenHash: string; userId: string }
): Promise<{ eventId: string } | undefined> => {
  const [row] = await db
    .update(eventMember)
    .set({
      userId: accept.userId,
      status: MemberStatus.Active,
      inviteTokenHash: null,
    })
    .where(
      and(
        eq(eventMember.inviteTokenHash, accept.tokenHash),
        eq(eventMember.status, MemberStatus.Invited),
        eq(eventMember.email, accept.email)
      )
    )
    .returning({ eventId: eventMember.eventId });

  return row;
};

// Members who are removed, or on another event, are not changed.
export const setAllTeams = async (
  db: Database,
  change: { allTeams: boolean; eventId: string; memberId: string }
): Promise<EventMember | undefined> => {
  const [row] = await db
    .update(eventMember)
    .set({ allTeams: change.allTeams })
    .where(
      and(
        eq(eventMember.id, change.memberId),
        eq(eventMember.eventId, change.eventId),
        ne(eventMember.status, MemberStatus.Removed)
      )
    )
    .returning();

  return row;
};

export const replaceMemberTeams = async (
  db: Database,
  memberId: string,
  teamIds: string[]
): Promise<void> => {
  const cleared = db
    .delete(memberTeam)
    .where(eq(memberTeam.memberId, memberId));

  if (teamIds.length === 0) {
    await cleared;
    return;
  }

  // Sent together: the insert runs after the delete on the same connection.
  await Promise.all([
    cleared,
    db
      .insert(memberTeam)
      .values(teamIds.map((teamId) => ({ memberId, teamId }))),
  ]);
};

export const hasOtherActiveOrganiser = async (
  db: Database,
  eventId: string,
  memberId: string
): Promise<boolean> => {
  const other = await db.query.eventMember.findFirst({
    where: {
      eventId,
      id: { ne: memberId },
      role: MemberRole.Organiser,
      status: MemberStatus.Active,
    },
    columns: { id: true },
  });

  return other !== undefined;
};

// Keeps the row as history; the member loses their teams and any pending invitation.
export const markMemberRemoved = async (
  db: Database,
  memberId: string
): Promise<void> => {
  await db
    .update(eventMember)
    .set({ status: MemberStatus.Removed, inviteTokenHash: null })
    .where(eq(eventMember.id, memberId));
  await db.delete(memberTeam).where(eq(memberTeam.memberId, memberId));
};

// The longest-serving active organiser, whom replies to guest emails go to.
export const findOrganiserId = async (
  db: Database,
  eventId: string
): Promise<string | undefined> => {
  const organiser = await db.query.eventMember.findFirst({
    where: {
      eventId,
      role: MemberRole.Organiser,
      status: MemberStatus.Active,
    },
    columns: { id: true },
    orderBy: { createdAt: "asc" },
  });

  return organiser?.id;
};

export const findMemberEventId = async (
  db: Database,
  memberId: string
): Promise<string | undefined> => {
  const member = await db.query.eventMember.findFirst({
    where: { id: memberId },
    columns: { eventId: true },
  });

  return member?.eventId;
};

// Members' addresses by ID, whatever their status; one no longer in the database has none.
export const listMemberEmails = async (
  db: Database,
  memberIds: string[]
): Promise<Map<string, string>> => {
  if (memberIds.length === 0) {
    return new Map();
  }

  const members = await db.query.eventMember.findMany({
    where: { id: { in: memberIds } },
    columns: { id: true, email: true },
  });

  return new Map(members.map(({ id, email }) => [id, email]));
};

// Members who are not removed, with their teams and availability, for the engine.
export const listSchedulableMembers = async (db: Database, eventId: string) => {
  const members = await db.query.eventMember.findMany({
    where: { eventId, status: { ne: MemberStatus.Removed } },
    columns: { id: true, userId: true, status: true, allTeams: true },
    orderBy: { id: "asc" },
    with: {
      memberTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      blocks: {
        columns: { startsAt: true, endsAt: true },
        orderBy: { startsAt: "asc" },
      },
    },
  });

  return members.map(({ memberTeams, ...member }) => ({
    ...member,
    teamIds: memberTeams.map(({ teamId }) => teamId),
  }));
};

// Locks every active host's user of these events, in user ID order so two transactions cannot
// deadlock. Taken after lockEvent, before the engine picks any host, so the hosts' bookings
// in other events cannot change between loading the snapshot and committing.
export const lockActiveHosts = async (
  db: Database,
  eventIds: string[]
): Promise<void> => {
  await db.execute(sql`
    select pg_advisory_xact_lock(hashtextextended(user_id, 0))
    from (
      select distinct user_id from event_member
      where ${inArray(eventMember.eventId, eventIds)} and status = ${MemberStatus.Active} and user_id is not null
      order by user_id
    ) as hosts`);
};

const memberNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Member not found");

const needsAnOrganiser = () =>
  moduleError(MODULE, "CONFLICT", "An event needs at least one organiser");

const organisersOnly = () =>
  moduleError(MODULE, "FORBIDDEN", "Only organisers can do this");

// Sent behind lockEvent, so a caller demoted or removed meanwhile is judged as they are now.
const findCaller = async (
  db: Database,
  eventId: string,
  callerId: string
): Promise<EventMember | undefined> =>
  await db.query.eventMember.findFirst({
    where: { id: callerId, eventId, status: MemberStatus.Active },
  });

// Called once somebody stops being an organiser, with their row as it was before. Theirs are
// the only connections this can end: an invited organiser has linked nothing yet.
const endConnectionsOf = async (
  db: Database,
  member: EventMember
): Promise<void> => {
  if (
    member.role !== MemberRole.Organiser ||
    member.status !== MemberStatus.Active ||
    member.userId === null
  ) {
    return;
  }

  await unlinkUserConnections(db, member.eventId, member.userId);
};

const toView = (member: EventMember, teamIds: string[]): MemberView => ({
  id: member.id,
  eventId: member.eventId,
  userId: member.userId,
  email: member.email,
  role: member.role,
  status: member.status,
  allTeams: member.allTeams,
  teamIds,
});

const findMember = async (
  db: Database,
  eventId: string,
  memberId: string
): Promise<EventMember> => {
  const found = await findCurrentMember(db, eventId, memberId);

  if (!found) {
    throw memberNotFound();
  }

  return found;
};

const sendInvitation = async (
  db: Database,
  invite: {
    callerId: string;
    eventId: string;
    inviter: Inviter;
    memberId: string;
    role: MemberRole;
    token: string;
    webUrl: string;
  }
): Promise<void> => {
  const found = await findEventName(db, invite.eventId);

  if (!found) {
    throw moduleError(MODULE, "NOT_FOUND", "Event not found");
  }

  await enqueueEmail(db, {
    ...memberInvitationEmail({
      inviterName: invite.inviter.name,
      eventName: found.name,
      role: invite.role,
      link: `${invite.webUrl}/invite/${invite.token}`,
    }),
    memberId: invite.memberId,
    replyToId: invite.callerId,
  });
};

export const inviteMember = async (
  db: Database,
  invite: {
    callerId: string;
    email: string;
    eventId: string;
    inviter: Inviter;
    role: MemberRole;
    webUrl: string;
  }
): Promise<MemberView> => {
  const email = invite.email.trim().toLowerCase();

  return await db.transaction(async (tx) => {
    const { token, hash } = await newToken();
    // The caller is read behind the lock on the same connection, so once it is held.
    const [, caller] = await Promise.all([
      lockEvent(tx, invite.eventId),
      findCaller(tx, invite.eventId, invite.callerId),
    ]);

    if (!caller) {
      throw eventNotFound();
    }

    if (
      invite.role === MemberRole.Organiser &&
      caller.role !== MemberRole.Organiser
    ) {
      throw organisersOnly();
    }

    const row = await upsertInvitedMember(tx, {
      eventId: invite.eventId,
      email,
      role: invite.role,
      inviteTokenHash: hash,
    });

    if (!row) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This person is already on the event"
      );
    }

    await sendInvitation(tx, { ...invite, memberId: row.id, token });

    return toView(row, []);
  });
};

export const resendInvite = async (
  db: Database,
  resend: {
    callerId: string;
    eventId: string;
    inviter: Inviter;
    memberId: string;
    webUrl: string;
  }
): Promise<MemberView> =>
  await db.transaction(async (tx) => {
    const { token, hash } = await newToken();
    const row = await setInviteToken(tx, {
      eventId: resend.eventId,
      memberId: resend.memberId,
      inviteTokenHash: hash,
    });

    if (!row) {
      await findMember(tx, resend.eventId, resend.memberId);

      throw moduleError(
        MODULE,
        "CONFLICT",
        "Only an invited member can be sent the invitation again"
      );
    }

    const [, teamIds] = await Promise.all([
      sendInvitation(tx, {
        ...resend,
        role: row.role,
        token,
      }),
      listMemberTeamIds(tx, row.id),
    ]);

    return toView(row, teamIds);
  });

export const acceptInvite = async (
  db: Database,
  accept: { token: string; user: { id: string; email: string } }
): Promise<{ eventId: string }> => {
  const tokenHash = await hashToken(accept.token);
  const activated = await activateMember(db, {
    tokenHash,
    email: accept.user.email.toLowerCase(),
    userId: accept.user.id,
  });

  if (activated) {
    return activated;
  }

  // Nothing was activated: say whether the invitation is gone or for someone else.
  if (await findInvitedMember(db, tokenHash)) {
    throw moduleError(
      MODULE,
      "FORBIDDEN",
      "This invitation is for another email address"
    );
  }

  throw moduleError(MODULE, "NOT_FOUND", "Invitation not found");
};

export const setMemberTeams = async (
  db: Database,
  change: {
    allTeams: boolean;
    eventId: string;
    memberId: string;
    teamIds: string[];
  }
): Promise<MemberView> => {
  const teamIds = [...new Set(change.teamIds)].sort();

  return await db.transaction(async (tx) => {
    const [row, known] = await Promise.all([
      setAllTeams(tx, change),
      teamIds.length > 0 ? countEventTeams(tx, change.eventId, teamIds) : 0,
    ]);

    if (!row) {
      throw memberNotFound();
    }

    if (known !== teamIds.length) {
      throw moduleError(MODULE, "NOT_FOUND", "Team not found");
    }

    await replaceMemberTeams(tx, row.id, teamIds);

    return toView(row, teamIds);
  });
};

export const removeMember = async (
  db: Database,
  removal: { callerId: string; eventId: string; memberId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    // The lock stops two removals from each leaving the other as the last organiser. The reads
    // are sent behind it on the same connection, so they run once it is held.
    const [, caller, member, otherOrganiser] = await Promise.all([
      lockEvent(tx, removal.eventId),
      findCaller(tx, removal.eventId, removal.callerId),
      findCurrentMember(tx, removal.eventId, removal.memberId),
      hasOtherActiveOrganiser(tx, removal.eventId, removal.memberId),
    ]);

    if (!caller) {
      throw eventNotFound();
    }

    if (!member) {
      throw memberNotFound();
    }

    // Judged on the rows read behind the lock, so a promotion made meanwhile counts.
    if (
      member.role === MemberRole.Organiser &&
      caller.role !== MemberRole.Organiser
    ) {
      throw organisersOnly();
    }

    const lastOrganiser =
      member.role === MemberRole.Organiser &&
      member.status === MemberStatus.Active &&
      !otherOrganiser;

    if (lastOrganiser) {
      throw needsAnOrganiser();
    }

    await markMemberRemoved(tx, member.id);
    await endConnectionsOf(tx, member);
  });
};

export const setMemberRole = async (
  db: Database,
  change: {
    callerId: string;
    eventId: string;
    memberId: string;
    role: MemberRole;
  }
): Promise<MemberView> =>
  await db.transaction(async (tx) => {
    // The lock stops two demotions from each leaving the other as the last organiser, as
    // in removeMember.
    const [, caller, member, otherOrganiser] = await Promise.all([
      lockEvent(tx, change.eventId),
      findCaller(tx, change.eventId, change.callerId),
      findCurrentMember(tx, change.eventId, change.memberId),
      hasOtherActiveOrganiser(tx, change.eventId, change.memberId),
    ]);

    if (!caller) {
      throw eventNotFound();
    }

    if (caller.role !== MemberRole.Organiser) {
      throw organisersOnly();
    }

    if (!member) {
      throw memberNotFound();
    }

    const demotesLastOrganiser =
      member.role === MemberRole.Organiser &&
      member.status === MemberStatus.Active &&
      change.role !== MemberRole.Organiser &&
      !otherOrganiser;

    if (demotesLastOrganiser) {
      throw needsAnOrganiser();
    }

    const [[row], teamIds] = await Promise.all([
      tx
        .update(eventMember)
        .set({ role: change.role })
        .where(eq(eventMember.id, member.id))
        .returning(),
      listMemberTeamIds(tx, member.id),
      change.role === MemberRole.Organiser
        ? undefined
        : endConnectionsOf(tx, member),
    ]);

    if (!row) {
      throw memberNotFound();
    }

    return toView(row, teamIds);
  });
