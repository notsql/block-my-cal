import type { Database } from "@bmc/db";
import type { EventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import { memberTeam } from "@bmc/db/schema/member-team";
import { MemberRole, MemberStatus } from "@bmc/models/event-member";
import { eq } from "drizzle-orm";

import { memberInvitationEmail } from "../emails/member-invitation";
import { moduleError } from "../lib/errors";
import { hashToken, newToken } from "../lib/token";
import { lockEvent } from "./event.service";
import { enqueueEmail } from "./job.service";

const MODULE = "eventMember";

// What the API returns for a member: never the invite token hash.
export interface MemberView {
  allTeams: boolean;
  email: string;
  eventId: string;
  id: string;
  role: MemberRole;
  status: MemberStatus;
  teamIds: string[];
  userId: string | null;
}

interface Inviter {
  email: string;
  name: string;
}

const memberNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Member not found");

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

const teamIdsOf = async (db: Database, memberId: string): Promise<string[]> => {
  const rows = await db.query.memberTeam.findMany({
    where: { memberId },
    columns: { teamId: true },
    orderBy: { teamId: "asc" },
  });

  return rows.map(({ teamId }) => teamId);
};

// Removed members are history, so every lookup by ID skips them.
const findMember = async (
  db: Database,
  eventId: string,
  memberId: string
): Promise<EventMember> => {
  const found = await db.query.eventMember.findFirst({
    where: { id: memberId, eventId, status: { ne: MemberStatus.Removed } },
  });

  if (!found) {
    throw memberNotFound();
  }

  return found;
};

const sendInvitation = async (
  db: Database,
  invite: {
    email: string;
    eventId: string;
    inviter: Inviter;
    role: MemberRole;
    token: string;
    webUrl: string;
  }
): Promise<void> => {
  const found = await db.query.event.findFirst({
    where: { id: invite.eventId },
    columns: { name: true },
  });

  if (!found) {
    throw moduleError(MODULE, "NOT_FOUND", "Event not found");
  }

  await enqueueEmail(
    db,
    memberInvitationEmail({
      to: invite.email,
      replyTo: invite.inviter.email,
      inviterName: invite.inviter.name,
      eventName: found.name,
      role: invite.role,
      link: `${invite.webUrl}/invite/${invite.token}`,
    })
  );
};

export const findActiveMember = async (
  db: Database,
  eventId: string,
  userId: string
): Promise<EventMember | undefined> =>
  await db.query.eventMember.findFirst({
    where: { eventId, userId, status: MemberStatus.Active },
  });

export const listMembers = async (
  db: Database,
  eventId: string
): Promise<MemberView[]> => {
  const members = await db.query.eventMember.findMany({
    where: { eventId, status: { ne: MemberStatus.Removed } },
    columns: { inviteTokenHash: false, createdAt: false, updatedAt: false },
    with: {
      memberTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
    },
    orderBy: { createdAt: "asc", id: "asc" },
  });

  return members.map(({ memberTeams, ...member }) => ({
    ...member,
    teamIds: memberTeams.map(({ teamId }) => teamId),
  }));
};

export const inviteMember = async (
  db: Database,
  invite: {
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
    const invited = {
      role: invite.role,
      status: MemberStatus.Invited,
      userId: null,
      allTeams: false,
      inviteTokenHash: hash,
    };

    // One statement: a new email inserts, a removed member is invited again on their row,
    // and anyone else already on the event updates nothing, so no row comes back.
    const [row] = await tx
      .insert(eventMember)
      .values({ ...invited, eventId: invite.eventId, email })
      .onConflictDoUpdate({
        target: [eventMember.eventId, eventMember.email],
        set: invited,
        setWhere: eq(eventMember.status, MemberStatus.Removed),
      })
      .returning();

    if (!row) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "This person is already on the event"
      );
    }

    await sendInvitation(tx, { ...invite, email, token });

    return toView(row, []);
  });
};

export const resendInvite = async (
  db: Database,
  resend: {
    eventId: string;
    inviter: Inviter;
    memberId: string;
    webUrl: string;
  }
): Promise<MemberView> =>
  await db.transaction(async (tx) => {
    const member = await findMember(tx, resend.eventId, resend.memberId);

    if (member.status !== MemberStatus.Invited) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Only an invited member can be sent the invitation again"
      );
    }

    const { token, hash } = await newToken();
    const [row] = await tx
      .update(eventMember)
      .set({ inviteTokenHash: hash })
      .where(eq(eventMember.id, member.id))
      .returning();

    if (!row) {
      throw memberNotFound();
    }

    await sendInvitation(tx, {
      ...resend,
      email: row.email,
      role: row.role,
      token,
    });

    return toView(row, await teamIdsOf(tx, row.id));
  });

export const acceptInvite = async (
  db: Database,
  accept: { token: string; user: { id: string; email: string } }
): Promise<{ eventId: string }> => {
  const hash = await hashToken(accept.token);
  const member = await db.query.eventMember.findFirst({
    where: { inviteTokenHash: hash, status: MemberStatus.Invited },
  });

  if (!member) {
    throw moduleError(MODULE, "NOT_FOUND", "Invitation not found");
  }

  if (member.email !== accept.user.email.toLowerCase()) {
    throw moduleError(
      MODULE,
      "FORBIDDEN",
      "This invitation is for another email address"
    );
  }

  await db
    .update(eventMember)
    .set({
      userId: accept.user.id,
      status: MemberStatus.Active,
      inviteTokenHash: null,
    })
    .where(eq(eventMember.id, member.id));

  return { eventId: member.eventId };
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
    const member = await findMember(tx, change.eventId, change.memberId);

    if (teamIds.length > 0) {
      const found = await tx.query.team.findMany({
        where: { eventId: change.eventId, id: { in: teamIds } },
        columns: { id: true },
      });

      if (found.length !== teamIds.length) {
        throw moduleError(MODULE, "NOT_FOUND", "Team not found");
      }
    }

    const [row] = await tx
      .update(eventMember)
      .set({ allTeams: change.allTeams })
      .where(eq(eventMember.id, member.id))
      .returning();

    if (!row) {
      throw memberNotFound();
    }

    await tx.delete(memberTeam).where(eq(memberTeam.memberId, member.id));

    if (teamIds.length > 0) {
      await tx
        .insert(memberTeam)
        .values(teamIds.map((teamId) => ({ memberId: member.id, teamId })));
    }

    return toView(row, teamIds);
  });
};

export const removeMember = async (
  db: Database,
  removal: { eventId: string; memberId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    // The lock stops two removals from each leaving the other as the last organiser.
    await lockEvent(tx, removal.eventId);

    const member = await findMember(tx, removal.eventId, removal.memberId);

    if (
      member.role === MemberRole.Organiser &&
      member.status === MemberStatus.Active
    ) {
      const organisers = await tx.query.eventMember.findMany({
        where: {
          eventId: removal.eventId,
          role: MemberRole.Organiser,
          status: MemberStatus.Active,
        },
        columns: { id: true },
      });

      if (organisers.length <= 1) {
        throw moduleError(
          MODULE,
          "CONFLICT",
          "An event needs at least one organiser"
        );
      }
    }

    await tx
      .update(eventMember)
      .set({ status: MemberStatus.Removed, inviteTokenHash: null })
      .where(eq(eventMember.id, member.id));

    await tx.delete(memberTeam).where(eq(memberTeam.memberId, member.id));
  });
};
