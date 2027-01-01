import { EventStatus } from "@bmc/models/event";
import type { DayStates } from "@/components/timetable/day-state";
import { DayState } from "@/components/timetable/day-state";
import { addDays } from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import type { Format } from "@/lib/format";
import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

import type { PublicEvent } from "./booking-types";

const MINUTES_PER_DAY = 1440;

// The part of a range on each day it touches, in minutes after midnight.
const dayParts = (
  { endsAt, startsAt }: Range,
  timeZone: string
): { day: string; from: number; until: number }[] => {
  const [firstDay = "", start = ""] = toZonedClockTime(
    startsAt,
    timeZone
  ).split("T");
  const [lastDay = "", end = ""] = toZonedClockTime(endsAt, timeZone).split(
    "T"
  );
  const parts: { day: string; from: number; until: number }[] = [];

  for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) {
    parts.push({
      day,
      from: day === firstDay ? minutesOfDay(start) : 0,
      until: day === lastDay ? minutesOfDay(end) : MINUTES_PER_DAY,
    });
  }

  // One that ends at midnight has nothing on the day it ends.
  return parts.filter(({ until }) => until > 0);
};

// Which days have times on offer, and which have some picked.
export const statesByDay = (
  offered: Range[],
  picked: Range[],
  timeZone: string
): DayStates => {
  const daysOf = (ranges: Range[]): string[] =>
    ranges.flatMap((range) => dayParts(range, timeZone).map(({ day }) => day));

  return new Map([
    ...daysOf(offered).map((day) => [day, DayState.Free] as const),
    ...daysOf(picked).map((day) => [day, DayState.Picked] as const),
  ]);
};

// The first and last day with a time on offer, and the cell rows from the earliest to the latest.
export const offeredSpan = (
  offered: Range[],
  timeZone: string,
  cell: number
): { firstDay: string; lastDay: string; rows: number[] } | null => {
  const parts = offered.flatMap((range) => dayParts(range, timeZone));

  if (parts.length === 0) {
    return null;
  }

  const days = parts.map(({ day }) => day).sort();
  const first =
    Math.floor(Math.min(...parts.map(({ from }) => from)) / cell) * cell;
  const last = Math.max(...parts.map(({ until }) => until));
  const rows: number[] = [];

  for (let start = first; start < last; start += cell) {
    rows.push(start);
  }

  return { firstDay: days[0] ?? "", lastDay: days.at(-1) ?? "", rows };
};

// The same rule the server applies before it takes a new booking.
export const isTakingChoices = (
  event: Pick<PublicEvent, "bulkDeadline" | "status">,
  now: Date
): boolean => {
  if (event.status !== EventStatus.Open) {
    return false;
  }

  return event.bulkDeadline === null || now < event.bulkDeadline;
};

// Joined-up picks by the day they start on: "Sat 09/01" → ["10:00–11:00", "14:00–14:30"].
export const timesByDay = (
  ranges: Range[],
  timeZone: string,
  format: Format
): { day: string; label: string; times: string[] }[] => {
  const days = new Map<string, string[]>();

  for (const range of ranges) {
    const [day = "", start = ""] = toZonedClockTime(
      range.startsAt,
      timeZone
    ).split("T");
    const [, end = ""] = toZonedClockTime(range.endsAt, timeZone).split("T");
    const times = days.get(day) ?? [];
    times.push(
      `${format.formatTime(minutesOfDay(start))}–${format.formatTime(minutesOfDay(end))}`
    );
    days.set(day, times);
  }

  return [...days].map(([day, times]) => ({
    day,
    label: format.formatDayHeading(day),
    times,
  }));
};

// The same, with each day's times as one line: "10:00–11:00, 14:00–14:30".
export const rangesByDay = (
  ranges: Range[],
  timeZone: string,
  format: Format
): { day: string; label: string; times: string }[] =>
  timesByDay(ranges, timeZone, format).map((day) => ({
    ...day,
    times: day.times.join(", "),
  }));
