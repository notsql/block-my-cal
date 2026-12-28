import { cellMinutes, rowStarts } from "@/components/timetable/grid-geometry";
import { toZonedClockTime } from "@/lib/zoned-clock-time";

import type { EventDetail } from "../event-detail";
import type { Meeting } from "./meeting-types";

const MINUTES_PER_HOUR = 60;

export const cellKey = (day: string, start: number): string =>
  `${day}:${start}`;

// The meeting's day and the start of the cell it begins in, in the event's zone.
const cellOf = (
  meeting: Meeting,
  timeZone: string,
  cell: number
): { day: string; start: number } => {
  const [day = "", clock = ""] = toZonedClockTime(
    meeting.startsAt,
    timeZone
  ).split("T");
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);
  const sinceMidnight = hours * MINUTES_PER_HOUR + minutes;

  return { day, start: sinceMidnight - (sinceMidnight % cell) };
};

export interface CalendarCells {
  // Meetings by `cellKey`, earliest first.
  byCell: Map<string, Meeting[]>;
  cell: number;
  rows: number[];
}

// The event's working hours, unless a meeting falls outside them.
export const calendarCells = (
  meetings: Meeting[],
  event: Pick<EventDetail, "endTime" | "slotMinutes" | "startTime" | "timeZone">
): CalendarCells => {
  const cell = cellMinutes(event.slotMinutes);
  const byCell = new Map<string, Meeting[]>();
  const starts = new Set<number>();

  for (const meeting of meetings) {
    const { day, start } = cellOf(meeting, event.timeZone, cell);
    const key = cellKey(day, start);
    byCell.set(key, [...(byCell.get(key) ?? []), meeting]);
    starts.add(start);
  }

  const working = rowStarts(cell, false, event);
  const fits = [...starts].every((start) => working.includes(start));

  return { byCell, cell, rows: fits ? working : rowStarts(cell, true) };
};
