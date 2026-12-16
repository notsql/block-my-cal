import { MemberStatus } from "@bmc/models/event-member";
import type { MeetingIssue } from "@bmc/models/meeting";
import { MeetingFormat, MeetingIssueKind } from "@bmc/models/meeting";

import { covers, isGridStart, overlaps } from "./slots";
import { indexOf } from "./snapshot-index";
import { ALL_TEAM, serves, servesAny, teamsOf } from "./teams";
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

// The proposed meeting is judged against every other meeting, never against itself.
const hostBusy = (
  snapshot: Snapshot,
  member: EngineMember,
  proposed: ProposedMeeting
): boolean => {
  const inEvent = indexOf(snapshot).byHost.get(member.id) ?? [];
  const elsewhere =
    member.userId === null ? [] : (snapshot.busy[member.userId] ?? []);

  return (
    inEvent.some(
      (meeting) => meeting.id !== proposed.id && overlaps(meeting, proposed)
    ) || elsewhere.some((range) => overlaps(range, proposed))
  );
};

const checkHosts = (
  snapshot: Snapshot,
  proposed: ProposedMeeting,
  check: MeetingCheck
): EngineMember[] => {
  const { members } = indexOf(snapshot);
  const active: EngineMember[] = [];

  for (const memberId of proposed.hostIds) {
    const member = members.get(memberId);

    if (!member || member.status !== MemberStatus.Active) {
      check.warnings.push({ kind: MeetingIssueKind.HostInactive, memberId });
      continue;
    }

    active.push(member);

    if (hostBusy(snapshot, member, proposed)) {
      check.conflicts.push({ kind: MeetingIssueKind.HostBusy, memberId });
    }

    if (!covers(member.blocks, proposed)) {
      check.warnings.push({ kind: MeetingIssueKind.HostUnavailable, memberId });
    }

    if (!servesAny(member, proposed.teamIds)) {
      check.warnings.push({ kind: MeetingIssueKind.HostNotInTeams, memberId });
    }
  }

  return active;
};

const checkRoom = (
  snapshot: Snapshot,
  proposed: ProposedMeeting,
  check: MeetingCheck
): void => {
  const { roomId } = proposed;

  if (roomId === null) {
    const missing =
      proposed.format === MeetingFormat.InPerson && snapshot.event.requireRoom;

    if (missing) {
      check.warnings.push({ kind: MeetingIssueKind.RoomMissing });
    }

    return;
  }

  const taken = indexOf(snapshot).byRoom.get(roomId) ?? [];
  const busy = taken.some(
    (meeting) => meeting.id !== proposed.id && overlaps(meeting, proposed)
  );

  if (busy) {
    check.conflicts.push({ kind: MeetingIssueKind.RoomBusy, roomId });
  }

  const room = snapshot.rooms.find(({ id }) => id === roomId);

  if (!(room && covers(room.blocks, proposed))) {
    check.warnings.push({ kind: MeetingIssueKind.RoomUnavailable, roomId });
  }
};

// Checks a meeting against everything else in the event, as the engine would place it,
// without refusing what an organiser may choose to do by hand. The snapshot's index is
// shared across calls, so checking every meeting in turn builds it only once.
export const checkMeeting = (
  snapshot: Snapshot,
  proposed: ProposedMeeting
): MeetingCheck => {
  const check: MeetingCheck = { conflicts: [], warnings: [] };

  if (!isGridStart(snapshot.event, proposed.startsAt)) {
    check.warnings.push({ kind: MeetingIssueKind.OffGrid });
  }

  const hosts = checkHosts(snapshot, proposed, check);

  for (const teamId of teamsOf(proposed.teamIds)) {
    const serving = hosts.filter((member) => serves(member, teamId)).length;

    if (serving >= snapshot.event.hostsPerTeam) {
      continue;
    }

    // The All team has no id of its own outside the engine.
    check.warnings.push(
      teamId === ALL_TEAM
        ? { kind: MeetingIssueKind.TeamShort }
        : { kind: MeetingIssueKind.TeamShort, teamId }
    );
  }

  checkRoom(snapshot, proposed, check);

  return check;
};
