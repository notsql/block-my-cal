import type { MeetingIssue } from "@bmc/models/meeting";
import { MeetingFormat, MeetingIssueKind } from "@bmc/models/meeting";

import { checkMeeting } from "./check";
import { formPanel } from "./panel";
import { freeRooms } from "./rooms";
import { freeHosts } from "./slots";
import {
  addToIndex,
  compareIds,
  indexOf,
  removeFromIndex,
} from "./snapshot-index";
import type { EngineMeeting, Snapshot } from "./types";

export interface Repair {
  changed: boolean;
  hostIds: string[];
  roomId: string | null;
}

const sameList = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((id, index) => id === b[index]);

// The meeting's room if still free, else another free room; undefined when a required
// room cannot be found. Online meetings and meetings with no room keep what they have.
const repairRoom = (
  others: Snapshot,
  meeting: EngineMeeting
): string | null | undefined => {
  if (meeting.format === MeetingFormat.Online || meeting.roomId === null) {
    return meeting.roomId;
  }

  const free = freeRooms(others, meeting);

  if (free.includes(meeting.roomId)) {
    return meeting.roomId;
  }

  const [replacement] = free;

  if (replacement) {
    return replacement;
  }

  return others.event.requireRoom ? undefined : null;
};

// Repairs a meeting against `others`: a snapshot whose index no longer holds it, so its own
// hosts and room are not busy with it.
const repairAgainst = (
  others: Snapshot,
  meeting: EngineMeeting
): Repair | null => {
  const free = new Set(freeHosts(others, meeting).map(({ id }) => id));
  const eligible = new Set(
    others.members
      .filter(
        (member) =>
          member.allTeams ||
          member.teamIds.some((teamId) => meeting.teamIds.includes(teamId))
      )
      .map(({ id }) => id)
  );
  const current = meeting.hosts.map(({ memberId }) => memberId);
  const keep = current.filter((id) => free.has(id) && eligible.has(id));

  const hostIds = formPanel(others, meeting, meeting.teamIds, keep);
  const roomId = repairRoom(others, meeting);

  if (hostIds === null || roomId === undefined) {
    return null;
  }

  const changed = !sameList(hostIds, current) || roomId !== meeting.roomId;

  if (changed && !others.event.autoReassign) {
    return null;
  }

  return { hostIds, roomId, changed };
};

// Step 6: re-checks a meeting at its existing time after a host is removed, availability
// or a room is withdrawn, or a team's minimum rises. Valid hosts stay; the panel is topped
// up and the room replaced. Returns null when the meeting needs attention: it cannot be
// repaired, or it needs a change and auto-reassign is off.
export const repairMeeting = (
  snapshot: Snapshot,
  meetingId: string
): Repair | null => {
  const meeting = snapshot.meetings.find(({ id }) => id === meetingId);

  if (!meeting) {
    throw new Error(`[scheduling] Meeting ${meetingId} is not in the snapshot`);
  }

  const others = {
    ...snapshot,
    meetings: snapshot.meetings.filter(({ id }) => id !== meetingId),
  };

  return repairAgainst(others, meeting);
};

const applyRepair = (
  meeting: EngineMeeting,
  repair: Repair,
  now: number
): EngineMeeting => ({
  ...meeting,
  roomId: repair.roomId,
  hosts: repair.hostIds.map(
    (memberId) =>
      meeting.hosts.find((host) => host.memberId === memberId) ?? {
        memberId,
        assignedAt: now,
      }
  ),
});

// Repairs several meetings, earliest first, each against the snapshot left by the ones
// before it, so a host or room freed up once is never handed to two overlapping meetings.
// `now` is when new hosts count as assigned, for the fairness order of later repairs.
// Like a run, it owns a working copy and keeps one index up to date in place: each meeting
// is taken out of the index, repaired, and put back as repaired.
export const repairMeetings = (
  snapshot: Snapshot,
  meetingIds: string[],
  now: number
): { meetingId: string; repair: Repair | null }[] => {
  const wanted = new Set(meetingIds);
  const ordered = snapshot.meetings
    .filter(({ id }) => wanted.has(id))
    .sort((a, b) => a.startsAt - b.startsAt || compareIds(a.id, b.id));
  const working: Snapshot = { ...snapshot, meetings: [...snapshot.meetings] };
  const index = indexOf(working);
  const results: { meetingId: string; repair: Repair | null }[] = [];

  for (const meeting of ordered) {
    removeFromIndex(index, meeting);

    const repair = repairAgainst(working, meeting);

    if (repair?.changed) {
      const repaired = applyRepair(meeting, repair, now);

      working.meetings[working.meetings.indexOf(meeting)] = repaired;
      addToIndex(index, repaired);
    } else {
      addToIndex(index, meeting);
    }

    results.push({ meetingId: meeting.id, repair });
  }

  return results;
};

// What changed: a member's availability or teams, a room's availability, or the hosts
// each team needs.
export type RepairCause =
  | { memberId: string }
  | { roomId: string }
  | { teamsShort: true };

const HOST_PROBLEMS: MeetingIssue["kind"][] = [
  MeetingIssueKind.HostInactive,
  MeetingIssueKind.HostUnavailable,
  MeetingIssueKind.HostNotInTeams,
];

const causedBy = (issue: MeetingIssue, cause: RepairCause): boolean => {
  if ("memberId" in cause) {
    return (
      issue.memberId === cause.memberId && HOST_PROBLEMS.includes(issue.kind)
    );
  }

  if ("roomId" in cause) {
    return (
      issue.roomId === cause.roomId &&
      issue.kind === MeetingIssueKind.RoomUnavailable
    );
  }

  return issue.kind === MeetingIssueKind.TeamShort;
};

// The meetings not yet started that the change has broken, earliest first. Meetings it did
// not touch are left alone, even if they break a rule, so arrangements made by hand stay.
export const affectedMeetings = (
  snapshot: Snapshot,
  cause: RepairCause,
  from: number
): string[] =>
  snapshot.meetings
    .filter((meeting) => meeting.startsAt >= from)
    .filter((meeting) => {
      const { warnings } = checkMeeting(snapshot, {
        ...meeting,
        hostIds: meeting.hosts.map(({ memberId }) => memberId),
      });

      return warnings.some((issue) => causedBy(issue, cause));
    })
    .sort((a, b) => a.startsAt - b.startsAt || compareIds(a.id, b.id))
    .map(({ id }) => id);
