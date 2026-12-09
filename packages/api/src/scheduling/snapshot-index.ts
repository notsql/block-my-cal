import type { EngineMeeting, Snapshot } from "./types";

interface Load {
  count: number;
  lastAssignedAt: number;
}

export interface SnapshotIndex {
  // Live meetings by host member ID and by room ID, for busy checks.
  byHost: Map<string, EngineMeeting[]>;
  byRoom: Map<string, EngineMeeting[]>;
  // Live meetings by start and team set, for joining group meetings.
  bySlotAndTeams: Map<string, EngineMeeting[]>;
  loads: Map<string, Load>;
}

const NEVER: Load = { count: 0, lastAssignedAt: Number.NEGATIVE_INFINITY };

// Snapshots are never mutated, so an index stays valid for its snapshot's life. The one
// exception is a run (run.ts), which owns its copy and keeps its index up to date itself.
const indexes = new WeakMap<Snapshot, SnapshotIndex>();

export const compareIds = (a: string, b: string): number => {
  if (a < b) {
    return -1;
  }

  if (a > b) {
    return 1;
  }

  return 0;
};

// Sorted team IDs joined into one string, so group meetings with identical teams match.
export const teamSetKey = (teamIds: string[]): string =>
  [...new Set(teamIds)].sort(compareIds).join(",");

export const slotAndTeamsKey = (startsAt: number, key: string): string =>
  `${startsAt}|${key}`;

const push = <T>(map: Map<string, T[]>, key: string, value: T): void => {
  const list = map.get(key);

  if (list) {
    list.push(value);
    return;
  }

  map.set(key, [value]);
};

// Adds one meeting to an index; a run calls it directly as it records each meeting.
export const addToIndex = (
  index: SnapshotIndex,
  meeting: EngineMeeting
): void => {
  if (meeting.roomId !== null) {
    push(index.byRoom, meeting.roomId, meeting);
  }

  push(
    index.bySlotAndTeams,
    slotAndTeamsKey(meeting.startsAt, meeting.teamSetKey),
    meeting
  );

  for (const { memberId, assignedAt } of meeting.hosts) {
    const load = index.loads.get(memberId) ?? NEVER;

    push(index.byHost, memberId, meeting);
    index.loads.set(memberId, {
      count: load.count + 1,
      lastAssignedAt: Math.max(load.lastAssignedAt, assignedAt),
    });
  }
};

const build = (snapshot: Snapshot): SnapshotIndex => {
  const index: SnapshotIndex = {
    byHost: new Map(),
    byRoom: new Map(),
    bySlotAndTeams: new Map(),
    loads: new Map(),
  };

  for (const meeting of snapshot.meetings) {
    addToIndex(index, meeting);
  }

  return index;
};

export const indexOf = (snapshot: Snapshot): SnapshotIndex => {
  const found = indexes.get(snapshot);

  if (found) {
    return found;
  }

  const index = build(snapshot);
  indexes.set(snapshot, index);

  return index;
};

export const meetingCount = (snapshot: Snapshot, memberId: string): number =>
  (indexOf(snapshot).loads.get(memberId) ?? NEVER).count;

// Orders member IDs least loaded first: fewest meetings in this event, then least
// recently assigned, then ID so the order never depends on input order.
export const byLoad = (
  snapshot: Snapshot
): ((a: string, b: string) => number) => {
  const { loads } = indexOf(snapshot);

  return (a, b) => {
    const loadA = loads.get(a) ?? NEVER;
    const loadB = loads.get(b) ?? NEVER;

    if (loadA.count !== loadB.count) {
      return loadA.count - loadB.count;
    }

    if (loadA.lastAssignedAt !== loadB.lastAssignedAt) {
      return loadA.lastAssignedAt < loadB.lastAssignedAt ? -1 : 1;
    }

    return compareIds(a, b);
  };
};
