import { cellMinutes, pageDays } from "@/components/timetable/grid-geometry";
import { fromZonedClockTime } from "@/lib/zoned-clock-time";

import type { EventDetail } from "../../-components/event-detail";

const MAX_DAYS = 5;
const MINUTES_PER_DAY = 1440;
const OPENS = 600;
const CLOSES = 960;

// The part of the hours above that is free on each day, one after another.
const FREE_PARTS = [
  { from: 0, until: 0.5 },
  { from: 0.5, until: 1 },
  { from: 0.2, until: 0.7 },
  { from: 0.6, until: 1 },
  { from: 0, until: 0.3 },
];

// Starts of a length of time, counted from midnight as the server cuts slots, that fit the
// hours above. When it is too long for that, those that share any time with them.
const startsInHours = (minutes: number): number[] => {
  const starts: number[] = [];

  for (let at = 0; at + minutes <= MINUTES_PER_DAY; at += minutes) {
    starts.push(at);
  }

  const fitting = starts.filter((at) => at >= OPENS && at + minutes <= CLOSES);

  if (fitting.length > 0) {
    return fitting;
  }

  return starts.filter((at) => at < CLOSES && at + minutes > OPENS);
};

// Made-up free times on an event's first days, with a few of them picked, to show what guests
// see. Short slots come in runs that fill the calendar's cells, or none would show.
export const exampleTimes = ({
  endsOn,
  slotMinutes,
  startsOn,
  timeZone,
}: Pick<EventDetail, "endsOn" | "slotMinutes" | "startsOn" | "timeZone">): {
  days: string[];
  offered: Date[];
  picked: Date[];
} => {
  const days = pageDays(startsOn, endsOn, 0, MAX_DAYS);
  const cell = cellMinutes(slotMinutes);
  const cells = startsInHours(cell);

  const slotsIn = (day: string, cellStart: number): Date[] =>
    Array.from({ length: cell / slotMinutes }, (_slot, index) =>
      fromZonedClockTime(day, cellStart + index * slotMinutes, timeZone)
    );

  const free = FREE_PARTS.slice(0, days.length).map(({ from, until }) =>
    cells.slice(
      Math.floor(from * cells.length),
      Math.ceil(until * cells.length)
    )
  );

  return {
    days,
    offered: days.flatMap((day, index) =>
      (free[index] ?? []).flatMap((start) => slotsIn(day, start))
    ),
    // One from the middle of each of the first two days.
    picked: days.slice(0, 2).flatMap((day, index) => {
      const starts = free[index] ?? [];
      const middle = starts[Math.floor(starts.length / 2)];

      return middle === undefined ? [] : slotsIn(day, middle);
    }),
  };
};
