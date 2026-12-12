import { EventMode, EventStatus } from "@bmc/models/event";
import type { Range } from "@/components/timetable/ranges";
import { addRange } from "@/components/timetable/ranges";
import { formatDayHeading } from "@/lib/format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { PublicEvent } from "./booking-types";

export interface SlotDay {
  day: string;
  label: string;
  slots: { time: string; value: string }[];
}

// Starts arrive earliest first, so each day's times stay in order.
export const groupSlotsByDay = (
  starts: Date[],
  timeZone: string
): SlotDay[] => {
  const days = new Map<string, SlotDay>();

  for (const start of starts) {
    const [day = "", time = ""] = toZonedClockTime(start, timeZone).split("T");
    const found = days.get(day) ?? {
      day,
      label: formatDayHeading(day),
      slots: [],
    };
    found.slots.push({ time, value: start.toISOString() });
    days.set(day, found);
  }

  return [...days.values()];
};

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;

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

const minutesOfDay = (clock: string): number => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);

  return hours * MINUTES_PER_HOUR + minutes;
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

// The same rule the server applies before it takes a booking.
export const isTakingChoices = (
  event: Pick<PublicEvent, "bulkDeadline" | "mode" | "status">,
  now: Date
): boolean => {
  if (event.status !== EventStatus.Open) {
    return false;
  }

  if (event.mode !== EventMode.Bulk || event.bulkDeadline === null) {
    return true;
  }

  return now < event.bulkDeadline;
};

const clockTime = (instant: Date, timeZone: string): string =>
  toZonedClockTime(instant, timeZone).split("T")[1] ?? "";

// Joined-up picks by the day they start on: "Sat 09/01" → "10:00–11:00, 14:00–14:30".
export const rangesByDay = (
  ranges: Range[],
  timeZone: string
): { day: string; label: string; times: string }[] => {
  const days = new Map<string, string[]>();

  for (const range of ranges) {
    const [day = ""] = toZonedClockTime(range.startsAt, timeZone).split("T");
    const times = days.get(day) ?? [];
    times.push(
      `${clockTime(range.startsAt, timeZone)}–${clockTime(range.endsAt, timeZone)}`
    );
    days.set(day, times);
  }

  return [...days].map(([day, times]) => ({
    day,
    label: formatDayHeading(day),
    times: times.join(", "),
  }));
};
