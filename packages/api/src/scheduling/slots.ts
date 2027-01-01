import { MemberStatus } from "@bmc/models/event-member";

import { subtract } from "./ranges";
import { indexOf } from "./snapshot-index";
import type {
  EngineEvent,
  EngineMember,
  EngineRoom,
  Range,
  Snapshot,
} from "./types";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = MINUTES_PER_DAY * MS_PER_MINUTE;
const DISAMBIGUATIONS = ["earlier", "later"] as const;
const ACTIVE = MemberStatus.Active;

// What the grid of old starts depends on.
type Grid = Pick<EngineEvent, "slotMinutes" | "timeZone">;

interface LocalDay extends Range {
  // No clock change: it starts at 00:00, and wall time and elapsed time agree.
  isPlain: boolean;
}

// Each day's slot starts, per event object, so every block on a day shares one grid.
const dayGrids = new WeakMap<Grid, Map<string, number[]>>();

export const slotLength = (event: Pick<EngineEvent, "slotMinutes">): number =>
  event.slotMinutes * MS_PER_MINUTE;

export const overlaps = (a: Range, b: Range): boolean =>
  a.startsAt < b.endsAt && b.startsAt < a.endsAt;

export const covers = (blocks: Range[], slot: Range): boolean =>
  blocks.some(
    (block) => block.startsAt <= slot.startsAt && slot.endsAt <= block.endsAt
  );

export const localDate = (
  instant: number,
  timeZone: string
): Temporal.PlainDate =>
  Temporal.Instant.fromEpochMilliseconds(instant)
    .toZonedDateTimeISO(timeZone)
    .toPlainDate();

// A day from its first moment to the next day's.
export const localDay = (
  date: Temporal.PlainDate,
  timeZone: string
): LocalDay => {
  const midnight = date.toZonedDateTime(timeZone);
  const startsAt = midnight.epochMilliseconds;
  const endsAt = date
    .add({ days: 1 })
    .toZonedDateTime(timeZone).epochMilliseconds;
  const isPlain =
    midnight.hour === 0 &&
    midnight.minute === 0 &&
    endsAt - startsAt === MS_PER_DAY;

  return { startsAt, endsAt, isPlain };
};

// The slow path, for a day when the clocks change: each wall time is converted on its own.
// A wall time skipped by the clocks going forward has no slot; one repeated by the clocks
// going back has two.
const changeDayStarts = (date: Temporal.PlainDate, event: Grid): number[] => {
  const starts = new Set<number>();

  for (
    let minute = 0;
    minute + event.slotMinutes <= MINUTES_PER_DAY;
    minute += event.slotMinutes
  ) {
    const wall = date.toPlainDateTime({
      hour: Math.floor(minute / MINUTES_PER_HOUR),
      minute: minute % MINUTES_PER_HOUR,
    });

    for (const disambiguation of DISAMBIGUATIONS) {
      const zoned = wall.toZonedDateTime(event.timeZone, { disambiguation });

      if (zoned.toPlainDateTime().equals(wall)) {
        starts.add(zoned.epochMilliseconds);
      }
    }
  }

  return [...starts].sort((a, b) => a - b);
};

// Slot starts on one local day: every slotMinutes of wall-clock time from midnight, none
// crossing the next midnight. On a day with no clock change (a 24-hour day starting at
// 00:00) wall time and elapsed time agree, so the starts are simple steps from midnight.
const computeDayGrid = (date: Temporal.PlainDate, event: Grid): number[] => {
  const { isPlain, startsAt } = localDay(date, event.timeZone);

  if (!isPlain) {
    return changeDayStarts(date, event);
  }

  const starts: number[] = [];

  for (
    let minute = 0;
    minute + event.slotMinutes <= MINUTES_PER_DAY;
    minute += event.slotMinutes
  ) {
    starts.push(startsAt + minute * MS_PER_MINUTE);
  }

  return starts;
};

const dayGrid = (date: Temporal.PlainDate, event: Grid): number[] => {
  let grids = dayGrids.get(event);

  if (!grids) {
    grids = new Map();
    dayGrids.set(event, grids);
  }

  const key = date.toString();
  const cached = grids.get(key);

  if (cached) {
    return cached;
  }

  const grid = computeDayGrid(date, event);
  grids.set(key, grid);

  return grid;
};

// The position of the first start at or after an instant, in starts sorted ascending.
const firstAtOrAfter = (starts: number[], instant: number): number => {
  let low = 0;
  let high = starts.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if ((starts[middle] ?? Number.POSITIVE_INFINITY) < instant) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }

  return low;
};

// The slots on the old grid, every slotMinutes from local midnight, lying wholly inside a
// range. New meetings are not tied to it: it serves the web app from before times were ranges.
export const gridSlots = (event: Grid, within: Range): Range[] => {
  const length = slotLength(event);
  const last = localDate(within.endsAt, event.timeZone);
  const slots: Range[] = [];

  for (
    let date = localDate(within.startsAt, event.timeZone);
    Temporal.PlainDate.compare(date, last) <= 0;
    date = date.add({ days: 1 })
  ) {
    const starts = dayGrid(date, event);

    // Starts are ascending, so the first one past the range ends the day.
    for (
      let at = firstAtOrAfter(starts, within.startsAt);
      at < starts.length;
      at += 1
    ) {
      const startsAt = starts[at] ?? Number.POSITIVE_INFINITY;
      const endsAt = startsAt + length;

      if (endsAt > within.endsAt) {
        break;
      }

      slots.push({ startsAt, endsAt });
    }
  }

  return slots;
};

const remembered = (
  known: Map<string, Range[]>,
  id: string,
  find: () => Range[]
): Range[] => {
  const found = known.get(id);

  if (found) {
    return found;
  }

  const free = find();
  known.set(id, free);

  return free;
};

// A host's availability less their live meetings, in this event or any other. None unless they
// are active.
export const hostFreeTime = (
  snapshot: Snapshot,
  member: EngineMember
): Range[] => {
  const { id, userId } = member;

  if (member.status !== ACTIVE || userId === null) {
    return [];
  }

  const { byHost, hostTimes } = indexOf(snapshot);

  return remembered(hostTimes, id, () =>
    subtract(member.blocks, [
      ...(byHost.get(id) ?? []),
      ...(snapshot.busy[userId] ?? []),
    ])
  );
};

// A room's availability less the live meetings in it.
export const roomFreeTime = (snapshot: Snapshot, room: EngineRoom): Range[] => {
  const { byRoom, roomTimes } = indexOf(snapshot);

  return remembered(roomTimes, room.id, () =>
    subtract(room.blocks, byRoom.get(room.id) ?? [])
  );
};

// The hosts free for the whole slot. `among` narrows the members considered.
export const freeHosts = (
  snapshot: Snapshot,
  slot: Range,
  among: EngineMember[] = snapshot.members
): EngineMember[] =>
  among.filter((member) => covers(hostFreeTime(snapshot, member), slot));
