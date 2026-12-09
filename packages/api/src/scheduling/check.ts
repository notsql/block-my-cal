import { MemberStatus } from "@bmc/models/event-member";
import type { MeetingIssue } from "@bmc/models/meeting";
import { MeetingFormat, MeetingIssueKind } from "@bmc/models/meeting";

import { covers, isGridStart, overlaps } from "./slots";
import { indexOf } from "./snapshot-index";
import type { EngineMember, Range, Snapshot } from "./types";

// A meeting as an organiser wants it after an edit by hand.
export interface ProposedMeeting extends Range {
  format: MeetingFormat;
  hostIds: string[];
  id: string;
  roomId: string | null;
  teamIds: string[];
}

export interface MeetingCheck {
  // Double bookings: the edit must be refused.
  conflicts: MeetingIssue[];
  // Allowed, but the organiser should know.
  warnings: MeetingIssue[];
}

const serves = (member: EngineMember, teamId: string): boolean =>
  member.allTeams || member.teamIds.includes(teamId);

const hostBusy = (
  others: Snapshot,
  member: EngineMember,
  slot: Range
): boolean => {
  const inEvent = indexOf(others).byHost.get(member.id) ?? [];
  const elsewhere =
    member.userId === null ? [] : (others.busy[member.userId] ?? []);

  return [...inEvent, ...elsewhere].some((range) => overlaps(range, slot));
};

const checkHosts = (
  others: Snapshot,
  proposed: ProposedMeeting,
  check: MeetingCheck
): EngineMember[] => {
  const members = new Map(others.members.map((member) => [member.id, member]));
  const active: EngineMember[] = [];

  for (const memberId of proposed.hostIds) {
    const member = members.get(memberId);

    if (!member || member.status !== MemberStatus.Active) {
      check.warnings.push({ kind: MeetingIssueKind.HostInactive, memberId });
      continue;
    }

    active.push(member);

    if (hostBusy(others, member, proposed)) {
      check.conflicts.push({ kind: MeetingIssueKind.HostBusy, memberId });
    }

    if (!covers(member.blocks, proposed)) {
      check.warnings.push({ kind: MeetingIssueKind.HostUnavailable, memberId });
    }

    if (!proposed.teamIds.some((teamId) => serves(member, teamId))) {
      check.warnings.push({ kind: MeetingIssueKind.HostNotInTeams, memberId });
    }
  }

  return active;
};

const checkRoom = (
  others: Snapshot,
  proposed: ProposedMeeting,
  check: MeetingCheck
): void => {
  const { roomId } = proposed;

  if (roomId === null) {
    const missing =
      proposed.format === MeetingFormat.InPerson && others.event.requireRoom;

    if (missing) {
      check.warnings.push({ kind: MeetingIssueKind.RoomMissing });
    }

    return;
  }

  const taken = indexOf(others).byRoom.get(roomId) ?? [];

  if (taken.some((meeting) => overlaps(meeting, proposed))) {
    check.conflicts.push({ kind: MeetingIssueKind.RoomBusy, roomId });
  }

  const room = others.rooms.find(({ id }) => id === roomId);

  if (!(room && covers(room.blocks, proposed))) {
    check.warnings.push({ kind: MeetingIssueKind.RoomUnavailable, roomId });
  }
};

// Checks a meeting against everything else in the event, as the engine would place it,
// without refusing what an organiser may choose to do by hand.
export const checkMeeting = (
  snapshot: Snapshot,
  proposed: ProposedMeeting
): MeetingCheck => {
  const others = {
    ...snapshot,
    meetings: snapshot.meetings.filter(({ id }) => id !== proposed.id),
  };
  const check: MeetingCheck = { conflicts: [], warnings: [] };

  if (!isGridStart(others.event, proposed.startsAt)) {
    check.warnings.push({ kind: MeetingIssueKind.OffGrid });
  }

  const hosts = checkHosts(others, proposed, check);

  for (const teamId of proposed.teamIds) {
    const serving = hosts.filter((member) => serves(member, teamId)).length;

    if (serving < others.event.hostsPerTeam) {
      check.warnings.push({ kind: MeetingIssueKind.TeamShort, teamId });
    }
  }

  checkRoom(others, proposed, check);

  return check;
};
