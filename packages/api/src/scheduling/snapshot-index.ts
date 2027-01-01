import type { EngineMeeting, EngineMember, Range, Snapshot } from "./types";

interface Load {
  count: number;
  lastAssignedAt: number;
}

export interface SnapshotIndex {
  // Live meetings by host member ID and by room ID, for busy checks.
  byHost: Map<string, EngineMeeting[]>;
  byRoom: Map<string, EngineMeeting[]>;
  // Live meetings by team set, for joining group meetings.
  byTeams: Map<string, EngineMeeting[]>;
  // Free time by host member ID and by room ID, once worked out. Adding or removing a meeting
  // forgets that of its hosts and room.
  hostTimes: Map<string, Range[]>;
  loads: Map<string, Load>;
  members: Map<string, EngineMember>;
  roomTimes: Map<string, Range[]>;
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

const push = <T>(map: Map<string, T[]>, key: string, value: T): void => {
  const list = map.get(key);

  if (list) {
    list.push(value);
    return;
  }

  map.set(key, [value]);
};

const pull = <T extends { id: string }>(
  map: Map<string, T[]>,
  key: string,
  id: string
): void => {
  const list = map.get(key)?.filter((item) => item.id !== id) ?? [];

  if (list.length === 0) {
    map.delete(key);
    return;
  }

  map.set(key, list);
};

// Adds one meeting to an index; a run calls it directly as it records each meeting.
export const addToIndex = (
  index: SnapshotIndex,
  meeting: EngineMeeting
): void => {
  if (meeting.roomId !== null) {
    push(index.byRoom, meeting.roomId, meeting);
    index.roomTimes.delete(meeting.roomId);
  }

  push(index.byTeams, meeting.teamSetKey, meeting);

  for (const { memberId, assignedAt } of meeting.hosts) {
    const load = index.loads.get(memberId) ?? NEVER;

    push(index.byHost, memberId, meeting);
    index.hostTimes.delete(memberId);
    index.loads.set(memberId, {
      count: load.count + 1,
      lastAssignedAt: Math.max(load.lastAssignedAt, assignedAt),
    });
  }
};

// Takes one meeting back out of an index, as if it had never been added. Each of its hosts'
// load is recounted from the meetings they still have, since a latest time cannot be undone.
export const removeFromIndex = (
  index: SnapshotIndex,
  meeting: EngineMeeting
): void => {
  if (meeting.roomId !== null) {
    pull(index.byRoom, meeting.roomId, meeting.id);
    index.roomTimes.delete(meeting.roomId);
  }

  pull(index.byTeams, meeting.teamSetKey, meeting.id);

  for (const { memberId } of meeting.hosts) {
    pull(index.byHost, memberId, meeting.id);
    index.hostTimes.delete(memberId);

    const left = index.byHost.get(memberId) ?? [];

    if (left.length === 0) {
      index.loads.delete(memberId);
      continue;
    }

    let lastAssignedAt = Number.NEGATIVE_INFINITY;

    for (const { hosts } of left) {
      for (const host of hosts) {
        if (host.memberId === memberId) {
          lastAssignedAt = Math.max(lastAssignedAt, host.assignedAt);
        }
      }
    }

    index.loads.set(memberId, { count: left.length, lastAssignedAt });
  }
};

const build = (snapshot: Snapshot): SnapshotIndex => {
  const index: SnapshotIndex = {
    byHost: new Map(),
    byRoom: new Map(),
    byTeams: new Map(),
    hostTimes: new Map(),
    loads: new Map(),
    members: new Map(snapshot.members.map((member) => [member.id, member])),
    roomTimes: new Map(),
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
