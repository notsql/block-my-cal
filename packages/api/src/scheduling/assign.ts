import { EventFormat } from "@bmc/models/event";

import { mergeRanges } from "../lib/time";
import { isDuringEvent } from "./event-bounds";
import { intersect, START_STEP, startsInside, timesFrom } from "./ranges";
import { placeAmong } from "./rooms";
import {
  covers,
  gridSlots,
  hostFreeTime,
  roomFreeTime,
  slotLength,
} from "./slots";
import {
  compareIds,
  indexOf,
  meetingCount,
  teamSetKey,
} from "./snapshot-index";
import { teamsOfKey } from "./teams";
import type { DraftMeeting, EngineMeeting, Range, Snapshot } from "./types";
import type { MeetingWindow } from "./windows";
import { meetingWindows } from "./windows";

// What a guest asks for. The times may come in any order.
interface Choice {
  teamIds: string[];
  times: Range[];
}

const since = (from: number): Range[] => [
  { startsAt: from, endsAt: Number.POSITIVE_INFINITY },
];

// The group meetings a guest choosing these teams could join from an instant on, earliest
// first: the same teams and space left.
const openMeetings = (
  snapshot: Snapshot,
  key: string,
  from: number
): EngineMeeting[] =>
  (indexOf(snapshot).byTeams.get(key) ?? [])
    .filter(
      (meeting) =>
        meeting.startsAt >= from &&
        meeting.guestCount < snapshot.event.groupCap &&
        isDuringEvent(snapshot.event, meeting)
    )
    .sort((a, b) => a.startsAt - b.startsAt || compareIds(a.id, b.id));

const newMeetingWindows = (
  snapshot: Snapshot,
  key: string,
  within: Range[]
): MeetingWindow[] => {
  const { event } = snapshot;

  return meetingWindows(
    snapshot,
    {
      teamIds: teamsOfKey(key),
      length: slotLength(event),
      needsRoom: event.requireRoom && event.format !== EventFormat.Online,
    },
    within
  );
};

// What a meeting leaves too short to use, before and after it, in the free time it goes into.
const unusableTime = (free: Range[], slot: Range, length: number): number => {
  const around = free.find((range) => covers([range], slot));

  if (!around) {
    return 0;
  }

  const before = slot.startsAt - around.startsAt;
  const after = around.endsAt - slot.endsAt;

  return (before < length ? before : 0) + (after < length ? after : 0);
};

// The best new meeting inside these times: the panel least loaded, then the least unusable
// time left to its hosts and room, then the earliest. Only the first and last start of each
// window are weighed: enough to sit against whatever is before or after it.
const newMeeting = (
  snapshot: Snapshot,
  key: string,
  within: Range[]
): DraftMeeting | null => {
  const { event } = snapshot;
  const { members } = indexOf(snapshot);
  const length = slotLength(event);
  let best: { draft: DraftMeeting; load: number; unusable: number } | null =
    null;

  for (const window of newMeetingWindows(snapshot, key, within)) {
    const { hostIds, roomIds } = window;
    const place = placeAmong(event, roomIds);
    const load = hostIds.reduce(
      (total, id) => total + meetingCount(snapshot, id),
      0
    );

    if (!place || (best && load > best.load)) {
      continue;
    }

    const room = snapshot.rooms.find(({ id }) => id === place.roomId);
    const freeTimes = hostIds.flatMap((id) => {
      const member = members.get(id);

      return member ? [hostFreeTime(snapshot, member)] : [];
    });

    if (room) {
      freeTimes.push(roomFreeTime(snapshot, room));
    }

    for (const startsAt of [window.startsAt, window.endsAt - START_STEP]) {
      const slot = { startsAt, endsAt: startsAt + length };
      const unusable = freeTimes.reduce(
        (total, free) => total + unusableTime(free, slot, length),
        0
      );

      if (
        best === null ||
        load < best.load ||
        (load === best.load && unusable < best.unusable)
      ) {
        best = {
          load,
          unusable,
          draft: {
            meetingId: null,
            ...slot,
            teamIds: teamsOfKey(key),
            teamSetKey: key,
            hostIds,
            ...place,
          },
        };
      }
    }
  }

  return best?.draft ?? null;
};

// Where a guest choosing these teams could be placed from an instant on: `starts` holds those
// of new meetings, every step from startsAt up to, but not including, endsAt.
const findFeasible = (
  snapshot: Snapshot,
  teamIds: string[],
  from: number
): { joinable: EngineMeeting[]; starts: Range[] } => {
  const key = teamSetKey(teamIds);

  return {
    joinable: openMeetings(snapshot, key, from),
    starts: mergeRanges(newMeetingWindows(snapshot, key, since(from))),
  };
};

// All the time, merged, that an interview with these teams could take up. A group meeting to
// join counts as at least an interview long, as that is the least a guest can choose.
export const feasibleTimes = (
  snapshot: Snapshot,
  teamIds: string[],
  from: number
): Range[] => {
  const { joinable, starts } = findFeasible(snapshot, teamIds, from);
  const length = slotLength(snapshot.event);

  return mergeRanges([
    ...timesFrom(starts, length),
    ...joinable.map(({ startsAt, endsAt }) => ({
      startsAt,
      endsAt: Math.max(endsAt, startsAt + length),
    })),
  ]);
};

// Of the starts on the old grid, those where a guest choosing these teams could be placed.
export const feasibleStarts = (
  snapshot: Snapshot,
  teamIds: string[],
  from: number
): number[] => {
  const { event } = snapshot;
  const { joinable, starts } = findFeasible(snapshot, teamIds, from);
  const length = slotLength(event);
  const found = new Set<number>();

  for (const range of timesFrom(starts, length)) {
    for (const { startsAt } of gridSlots(event, range)) {
      found.add(startsAt);
    }
  }

  for (const { startsAt, endsAt } of joinable) {
    const slot = { startsAt, endsAt: startsAt + length };

    if (endsAt <= slot.endsAt && gridSlots(event, slot).length > 0) {
      found.add(startsAt);
    }
  }

  return [...found].sort((a, b) => a - b);
};

// Counts the starts at which each guest could be placed, as bulk mode weighs who is hardest to
// place. Guests often share teams, so each team set is weighed once against the snapshot,
// which must not change while the counter is in use.
export const feasibilityCounter = (
  snapshot: Snapshot,
  from: number
): ((choice: Choice) => number) => {
  const length = slotLength(snapshot.event);
  const known = new Map<string, ReturnType<typeof findFeasible>>();

  return ({ teamIds, times }) => {
    const key = teamSetKey(teamIds);
    const merged = mergeRanges(times);
    const { joinable, starts } =
      known.get(key) ?? findFeasible(snapshot, teamIds, from);
    known.set(key, { joinable, starts });

    const joined = new Set(
      joinable
        .filter((meeting) => covers(merged, meeting))
        .map(({ startsAt }) => startsAt)
    );
    let total = joined.size;

    for (const range of intersect(starts, startsInside(merged, length))) {
      total += (range.endsAt - range.startsAt) / START_STEP;

      for (const startsAt of joined) {
        if (startsAt >= range.startsAt && startsAt < range.endsAt) {
          total -= 1;
        }
      }
    }

    return total;
  };
};

// Step 4: a meeting for a guest inside the times they chose, from an instant on, or null when
// there is none. Joining a group meeting adds no load, so it always beats a new one.
export const assignImmediate = (
  snapshot: Snapshot,
  { teamIds, times }: Choice,
  from: number
): DraftMeeting | null => {
  const key = teamSetKey(teamIds);
  const within = intersect(mergeRanges(times), since(from));
  const joined = openMeetings(snapshot, key, from).find((meeting) =>
    covers(within, meeting)
  );

  if (!joined) {
    return newMeeting(snapshot, key, within);
  }

  return {
    meetingId: joined.id,
    startsAt: joined.startsAt,
    endsAt: joined.endsAt,
    teamIds: joined.teamIds,
    teamSetKey: key,
    hostIds: joined.hosts.map(({ memberId }) => memberId),
    format: joined.format,
    roomId: joined.roomId,
  };
};
