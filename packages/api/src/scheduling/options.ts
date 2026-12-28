import { MeetingFormat } from "@bmc/models/meeting";

import { isDuringEvent } from "./event-bounds";
import { formPanel } from "./panel";
import { freeRooms } from "./rooms";
import { freeHosts, gridSlots, isGridStart } from "./slots";
import {
  addToIndex,
  compareIds,
  indexOf,
  removeFromIndex,
} from "./snapshot-index";
import { servesAny } from "./teams";
import type { EngineMeeting, Range, Snapshot } from "./types";

export interface EngineMeetingOptions {
  // Hosts on the meeting's teams free at its time.
  hostIds: string[];
  meetingId: string;
  // Rooms free at its time; none for an online meeting.
  roomIds: string[];
  // Of the times chosen for it, those not started where it could be held instead.
  startsAts: number[];
}

const roomsFor = (
  others: Snapshot,
  meeting: EngineMeeting,
  slot: Range
): string[] =>
  meeting.format === MeetingFormat.Online ? [] : freeRooms(others, slot);

const canHold = (
  others: Snapshot,
  meeting: EngineMeeting,
  slot: Range
): boolean => {
  const needsRoom =
    meeting.format === MeetingFormat.InPerson && others.event.requireRoom;

  if (needsRoom && roomsFor(others, meeting, slot).length === 0) {
    return false;
  }

  return formPanel(others, slot, meeting.teamIds) !== null;
};

const servingMembers = (snapshot: Snapshot, meeting: EngineMeeting) =>
  snapshot.members.filter((member) => servesAny(member, meeting.teamIds));

const optionsAgainst = (
  others: Snapshot,
  meeting: EngineMeeting,
  chosen: number[],
  from: number
): EngineMeetingOptions => {
  const length = meeting.endsAt - meeting.startsAt;
  const serving = servingMembers(others, meeting);
  const startsAts = [...new Set(chosen)]
    .filter(
      (startsAt) => startsAt >= from && isGridStart(others.event, startsAt)
    )
    .sort((a, b) => a - b)
    .filter((startsAt) =>
      canHold(others, meeting, { startsAt, endsAt: startsAt + length })
    );

  return {
    meetingId: meeting.id,
    startsAts,
    hostIds: freeHosts(others, meeting, serving)
      .map(({ id }) => id)
      .sort(compareIds),
    roomIds: roomsFor(others, meeting, meeting),
  };
};

// What an organiser could change each meeting to by hand: `chosen` holds, by meeting, the
// times its guests chose. Each meeting is judged against the others, never against itself,
// so its own hosts and room count as free. Like repairMeetings, it keeps one index on a
// working copy: each meeting is taken out, judged, and put back.
export const meetingOptions = (
  snapshot: Snapshot,
  chosen: Map<string, number[]>,
  from: number
): EngineMeetingOptions[] => {
  const working: Snapshot = { ...snapshot, meetings: [...snapshot.meetings] };
  const index = indexOf(working);

  return snapshot.meetings.map((meeting) => {
    removeFromIndex(index, meeting);

    const options = optionsAgainst(
      working,
      meeting,
      chosen.get(meeting.id) ?? [],
      from
    );

    addToIndex(index, meeting);

    return options;
  });
};

// Every grid start from an instant on where the meeting could be held instead, its own
// time included: a panel and, when one is required, a room are free. Only its own time may
// lie outside the event's working hours. Candidates come from the availability of hosts
// serving its teams, as in feasibleStarts.
export const availableStarts = (
  snapshot: Snapshot,
  meetingId: string,
  from: number
): number[] => {
  const meeting = snapshot.meetings.find(({ id }) => id === meetingId);

  if (!meeting) {
    throw new Error(`[scheduling] Meeting ${meetingId} is not in the snapshot`);
  }

  const others = {
    ...snapshot,
    meetings: snapshot.meetings.filter(({ id }) => id !== meetingId),
  };
  const length = meeting.endsAt - meeting.startsAt;
  const candidates = new Set<number>();

  for (const member of servingMembers(others, meeting)) {
    for (const block of member.blocks) {
      if (block.endsAt <= from) {
        continue;
      }

      const within = {
        startsAt: Math.max(block.startsAt, from),
        endsAt: block.endsAt,
      };

      for (const { startsAt } of gridSlots(others.event, within)) {
        candidates.add(startsAt);
      }
    }
  }

  return [...candidates]
    .sort((a, b) => a - b)
    .filter((startsAt) => {
      const slot = { startsAt, endsAt: startsAt + length };
      const allowed =
        startsAt === meeting.startsAt || isDuringEvent(others.event, slot);

      return allowed && canHold(others, meeting, slot);
    });
};
