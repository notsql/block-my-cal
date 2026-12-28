import { EventStatus } from "@bmc/models/event";
import type { DayStates } from "@/components/timetable/day-state";
import { DayState } from "@/components/timetable/day-state";
import type { Range } from "@/components/timetable/ranges";
import { addRange } from "@/components/timetable/ranges";
import type { Format } from "@/lib/format";
import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

import type { PublicEvent } from "./booking-types";

export interface SlotDay {
  day: string;
  label: string;
  slots: { time: string; value: string }[];
}

// Starts arrive earliest first, so each day's times stay in order.
export const groupSlotsByDay = (
  starts: Date[],
  timeZone: string,
  format: Format
): SlotDay[] => {
  const days = new Map<string, SlotDay>();

  for (const start of starts) {
    const [day = "", clock = ""] = toZonedClockTime(start, timeZone).split("T");
    const found = days.get(day) ?? {
      day,
      label: format.formatDayHeading(day),
      slots: [],
    };
    found.slots.push({
      time: format.formatTime(minutesOfDay(clock)),
      value: start.toISOString(),
    });
    days.set(day, found);
  }

  return [...days.values()];
};

const MS_PER_MINUTE = 60_000;

export const slotRange = (start: Date, slotMinutes: number): Range => ({
  startsAt: start,
  endsAt: new Date(start.getTime() + slotMinutes * MS_PER_MINUTE),
});

// The offered slots as joined-up ranges, the shape the timetable paints with.
export const slotRanges = (starts: Date[], slotMinutes: number): Range[] => {
  let ranges: Range[] = [];

  for (const start of starts) {
    ranges = addRange(ranges, slotRange(start, slotMinutes));
  }

  return ranges;
};

// Which days have times on offer, and which have some picked.
export const statesByDay = (
  offered: Date[],
  picked: Date[],
  timeZone: string
): DayStates => {
  const dayOf = (start: Date): string =>
    toZonedClockTime(start, timeZone).split("T")[0] ?? "";

  return new Map([
    ...offered.map((start) => [dayOf(start), DayState.Free] as const),
    ...picked.map((start) => [dayOf(start), DayState.Picked] as const),
  ]);
};

// The first and last day with a slot, and the cell rows from the earliest slot to the latest.
export const slotSpan = (
  starts: Date[],
  timeZone: string,
  cell: number
): { firstDay: string; lastDay: string; rows: number[] } | null => {
  if (starts.length === 0) {
    return null;
  }

  const clocks = starts.map((start) =>
    toZonedClockTime(start, timeZone).split("T")
  );
  const days = clocks.map(([day = ""]) => day).sort();
  const minutes = clocks.map(([, time = ""]) => minutesOfDay(time));
  const first = Math.floor(Math.min(...minutes) / cell) * cell;
  const last = Math.max(...minutes);
  const rows: number[] = [];

  for (let start = first; start <= last; start += cell) {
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
