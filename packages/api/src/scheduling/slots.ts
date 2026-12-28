import { MemberStatus } from "@bmc/models/event-member";

import { indexOf } from "./snapshot-index";
import type { EngineEvent, EngineMember, Range, Snapshot } from "./types";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = MINUTES_PER_DAY * MS_PER_MINUTE;
const DISAMBIGUATIONS = ["earlier", "later"] as const;
const ACTIVE = MemberStatus.Active;

interface DayGrid {
  // No clock change: the first start is midnight, and wall time and elapsed time agree.
  isPlain: boolean;
  starts: number[];
}

// Each day's slot starts, per event object, so every block on a day shares one grid.
const dayGrids = new WeakMap<EngineEvent, Map<string, DayGrid>>();
// Starts already checked, per event object: guests choose from the same few hundred.
const gridStarts = new WeakMap<EngineEvent, Map<number, boolean>>();

export const slotLength = (event: EngineEvent): number =>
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

// The slow path, for a day when the clocks change: each wall time is converted on its own.
// A wall time skipped by the clocks going forward has no slot; one repeated by the clocks
// going back has two.
const changeDayStarts = (
  date: Temporal.PlainDate,
  event: EngineEvent
): number[] => {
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
const computeDayGrid = (
  date: Temporal.PlainDate,
  event: EngineEvent
): DayGrid => {
  const midnight = date.toZonedDateTime(event.timeZone);
  const next = date.add({ days: 1 }).toZonedDateTime(event.timeZone);
  const plainDay =
    midnight.hour === 0 &&
    midnight.minute === 0 &&
    next.epochMilliseconds - midnight.epochMilliseconds === MS_PER_DAY;

  if (!plainDay) {
    return { isPlain: false, starts: changeDayStarts(date, event) };
  }

  const starts: number[] = [];

  for (
    let minute = 0;
    minute + event.slotMinutes <= MINUTES_PER_DAY;
    minute += event.slotMinutes
  ) {
    starts.push(midnight.epochMilliseconds + minute * MS_PER_MINUTE);
  }

  return { isPlain: true, starts };
};

export const dayGrid = (
  date: Temporal.PlainDate,
  event: EngineEvent
): DayGrid => {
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

// Step 1: the grid slots lying wholly inside a range.
export const gridSlots = (event: EngineEvent, within: Range): Range[] => {
  const length = slotLength(event);
  const last = localDate(within.endsAt, event.timeZone);
  const slots: Range[] = [];

  for (
    let date = localDate(within.startsAt, event.timeZone);
    Temporal.PlainDate.compare(date, last) <= 0;
    date = date.add({ days: 1 })
  ) {
    const { starts } = dayGrid(date, event);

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

// Whether an instant starts a grid slot: on the slot grid of its local day, ending by the
// next midnight. Cheaper than building the day's grid to look one start up.
const checkGridStart = (event: EngineEvent, startsAt: number): boolean => {
  const zoned = Temporal.Instant.fromEpochMilliseconds(
    startsAt
  ).toZonedDateTimeISO(event.timeZone);
  const minute = zoned.hour * MINUTES_PER_HOUR + zoned.minute;

  return (
    zoned.second === 0 &&
    zoned.millisecond === 0 &&
    minute % event.slotMinutes === 0 &&
    minute + event.slotMinutes <= MINUTES_PER_DAY
  );
};

// Active members whose availability covers the slot and who are on no overlapping
// live meeting, in this event or any other. `among` narrows the members considered.
export const freeHosts = (
  snapshot: Snapshot,
  slot: Range,
  among: EngineMember[] = snapshot.members
): EngineMember[] => {
  const { byHost } = indexOf(snapshot);

  return among.filter((member) => {
    if (member.status !== ACTIVE || member.userId === null) {
      return false;
    }

    if (!covers(member.blocks, slot)) {
      return false;
    }

    const inEvent = byHost.get(member.id) ?? [];
    const elsewhere = snapshot.busy[member.userId] ?? [];

    return !(
      inEvent.some((range) => overlaps(range, slot)) ||
      elsewhere.some((range) => overlaps(range, slot))
    );
  });
};

export const isGridStart = (event: EngineEvent, startsAt: number): boolean => {
  let checked = gridStarts.get(event);

  if (!checked) {
    checked = new Map();
    gridStarts.set(event, checked);
  }

  const known = checked.get(startsAt);

  if (known !== undefined) {
    return known;
  }

  const result = checkGridStart(event, startsAt);
  checked.set(startsAt, result);

  return result;
};
