import { cellMinutes, rowStarts } from "@/components/timetable/grid-geometry";
import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

import type { EventDetail } from "../event-detail";
import { laneSpans } from "./meeting-lanes";
import type { Meeting } from "./meeting-types";

const MINUTES_PER_DAY = 1440;
// Any shorter and a block has no room for a name.
const SHORTEST_BLOCK = 15;

export const cellKey = (day: string, start: number): string =>
  `${day}:${start}`;

// A meeting's day and its minutes after midnight, in the event's zone.
interface MeetingTimes {
  day: string;
  // When its block ends, which for a very short meeting is later than `endsAt`.
  end: number;
  endsAt: number;
  meeting: Meeting;
  start: number;
}

const timesOf = (meeting: Meeting, timeZone: string): MeetingTimes => {
  const [day = "", from = ""] = toZonedClockTime(
    meeting.startsAt,
    timeZone
  ).split("T");
  const [endDay = "", to = ""] = toZonedClockTime(
    meeting.endsAt,
    timeZone
  ).split("T");
  const start = minutesOfDay(from);
  const endsAt = endDay > day ? MINUTES_PER_DAY : minutesOfDay(to);

  return {
    day,
    end: Math.min(Math.max(endsAt, start + SHORTEST_BLOCK), MINUTES_PER_DAY),
    endsAt,
    meeting,
    start,
  };
};

export interface PlacedMeeting {
  // How far into its cell it starts.
  fromMinutes: number;
  lane: number;
  // How many lanes its day is split into while it lasts.
  lanes: number;
  meeting: Meeting;
  minutes: number;
}

export interface CalendarCells {
  // Meetings by the `cellKey` they start in, earliest first.
  byCell: Map<string, PlacedMeeting[]>;
  cell: number;
  rows: number[];
}

// The event's working hours, unless a meeting starts or ends outside them.
export const calendarCells = (
  meetings: Meeting[],
  event: Pick<EventDetail, "endTime" | "slotMinutes" | "startTime" | "timeZone">
): CalendarCells => {
  const cell = cellMinutes(event.slotMinutes);
  const byCell = new Map<string, PlacedMeeting[]>();
  const times = meetings
    .map((meeting) => timesOf(meeting, event.timeZone))
    .sort((a, b) => a.start - b.start);

  for (const today of Map.groupBy(times, ({ day }) => day).values()) {
    const lanes = laneSpans(today);

    for (const [index, { day, end, meeting, start }] of today.entries()) {
      const fromMinutes = start % cell;
      const key = cellKey(day, start - fromMinutes);
      const { lane, lanes: laneCount } = lanes[index] ?? { lane: 0, lanes: 1 };

      byCell.set(key, [
        ...(byCell.get(key) ?? []),
        {
          fromMinutes,
          lane,
          lanes: laneCount,
          meeting,
          minutes: end - start,
        },
      ]);
    }
  }

  const working = rowStarts(cell, false, event);
  const opens = working.at(0) ?? 0;
  const closes = (working.at(-1) ?? 0) + cell;
  const fits = times.every(
    ({ endsAt, start }) => start >= opens && endsAt <= closes
  );

  return { byCell, cell, rows: fits ? working : rowStarts(cell, true) };
};
