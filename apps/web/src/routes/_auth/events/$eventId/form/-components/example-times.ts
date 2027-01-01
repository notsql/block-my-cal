import { cellMinutes, pageDays } from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { mergeRanges } from "@/components/timetable/ranges";
import { fromZonedClockTime, minutesOfDay } from "@/lib/zoned-clock-time";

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

const MS_PER_MINUTE = 60_000;

type Hours = Pick<EventDetail, "endTime" | "startTime">;

// Starts of a length of time, counted from midnight, that fit the
// hours above and the event's own. Failing that, any that fit the event's own; and when it is
// too long for those too, those that share any time with the hours above.
const startsInHours = (
  minutes: number,
  { endTime, startTime }: Hours
): number[] => {
  const starts: number[] = [];

  for (let at = 0; at + minutes <= MINUTES_PER_DAY; at += minutes) {
    starts.push(at);
  }

  const from = startTime === null ? 0 : minutesOfDay(startTime);
  const until = endTime === null ? MINUTES_PER_DAY : minutesOfDay(endTime);
  const working = starts.filter((at) => at >= from && at + minutes <= until);
  const fitting = working.filter((at) => at >= OPENS && at + minutes <= CLOSES);

  if (fitting.length > 0) {
    return fitting;
  }

  // Hours that rule nothing out leave the choice below, nearer the middle of the day.
  if (working.length > 0 && working.length < starts.length) {
    return working;
  }

  return starts.filter((at) => at < CLOSES && at + minutes > OPENS);
};

// Made-up free times on an event's first days, with a few of them picked, to show what guests
// see: the starts of interviews. Short ones come in runs, or they would hardly show.
export const exampleTimes = ({
  endsOn,
  endTime,
  slotMinutes,
  startsOn,
  startTime,
  timeZone,
}: Pick<EventDetail, "endsOn" | "slotMinutes" | "startsOn" | "timeZone"> &
  Hours): {
  days: string[];
  offered: Date[];
  picked: Date[];
} => {
  const days = pageDays(startsOn, endsOn, 0, MAX_DAYS);
  const cell = cellMinutes(slotMinutes);
  const cells = startsInHours(cell, { endTime, startTime });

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

// Those interviews as joined-up ranges, the shape the calendar paints with.
export const interviewRanges = (starts: Date[], slotMinutes: number): Range[] =>
  mergeRanges(
    starts.map((start) => ({
      startsAt: start,
      endsAt: new Date(start.getTime() + slotMinutes * MS_PER_MINUTE),
    }))
  );
