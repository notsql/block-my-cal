import { MeetingFormat } from "@bmc/models/meeting";

import { mergeRanges } from "../lib/time";
import { formPanel } from "./panel";
import { intersect, roundUp } from "./ranges";
import { freeRooms } from "./rooms";
import { covers, freeHosts } from "./slots";
import {
  addToIndex,
  compareIds,
  indexOf,
  removeFromIndex,
} from "./snapshot-index";
import { servesAny } from "./teams";
import type { EngineMeeting, Range, Snapshot } from "./types";
import { meetingWindows } from "./windows";

const QUARTER_HOUR = 15 * 60_000;

export interface EngineMeetingOptions {
  // Hosts on the meeting's teams free at its time.
  hostIds: string[];
  meetingId: string;
  // Rooms free at its time; none for an online meeting.
  roomIds: string[];
  // Inside the times chosen for it, where it could be held instead.
  startsAts: number[];
}

const needsRoom = (others: Snapshot, meeting: EngineMeeting): boolean =>
  meeting.format === MeetingFormat.InPerson && others.event.requireRoom;

// Whether a panel and, when one is required, a room are free at the meeting's own time.
const canHold = (others: Snapshot, meeting: EngineMeeting): boolean => {
  if (needsRoom(others, meeting) && freeRooms(others, meeting).length === 0) {
    return false;
  }

  return formPanel(others, meeting, meeting.teamIds) !== null;
};

// Where the meeting could be held instead inside these times, from an instant on: of each
// unbroken window the first start and every one on a quarter hour. Only its own time may lie
// outside the event's.
const startsWithin = (
  others: Snapshot,
  meeting: EngineMeeting,
  times: Range[],
  from: number
): number[] => {
  const within = intersect(times, [
    { startsAt: from, endsAt: Number.POSITIVE_INFINITY },
  ]);
  const windows = mergeRanges(
    meetingWindows(
      others,
      {
        teamIds: meeting.teamIds,
        length: meeting.endsAt - meeting.startsAt,
        needsRoom: needsRoom(others, meeting),
      },
      within
    )
  );
  const starts = new Set<number>();

  for (const { startsAt, endsAt } of windows) {
    starts.add(startsAt);

    for (
      let at = roundUp(startsAt, QUARTER_HOUR);
      at < endsAt;
      at += QUARTER_HOUR
    ) {
      starts.add(at);
    }
  }

  if (covers(within, meeting) && canHold(others, meeting)) {
    starts.add(meeting.startsAt);
  }

  return [...starts].sort((a, b) => a - b);
};

const optionsAgainst = (
  others: Snapshot,
  meeting: EngineMeeting,
  chosen: Range[],
  from: number
): EngineMeetingOptions => {
  const serving = others.members.filter((member) =>
    servesAny(member, meeting.teamIds)
  );

  return {
    meetingId: meeting.id,
    startsAts: startsWithin(others, meeting, chosen, from),
    hostIds: freeHosts(others, meeting, serving)
      .map(({ id }) => id)
      .sort(compareIds),
    roomIds:
      meeting.format === MeetingFormat.Online ? [] : freeRooms(others, meeting),
  };
};

// What a member could change each meeting to by hand: `chosen` holds, by meeting, the
// ranges all its guests chose, in order and without overlaps. Each meeting is judged against
// the others, never against itself, so its own hosts and room count as free. Like
// repairMeetings, it keeps one index on a working copy: each meeting is taken out, judged,
// and put back.
export const meetingOptions = (
  snapshot: Snapshot,
  chosen: Map<string, Range[]>,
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

// Where the meeting could be held instead, whatever its guests chose.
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

  return startsWithin(
    others,
    meeting,
    [{ startsAt: from, endsAt: Number.POSITIVE_INFINITY }],
    from
  );
};
