import { fromZonedClockTime } from "@/lib/zoned-clock-time";

import type { Range } from "./ranges";

// When each cell starts and ends, by day and then by row.
export const cellSpans = ({
  cell,
  days,
  rows,
  timeZone,
}: {
  cell: number;
  days: string[];
  rows: number[];
  timeZone: string;
}): Range[][] =>
  days.map((day) =>
    rows.map((start) => ({
      startsAt: fromZonedClockTime(day, start, timeZone),
      endsAt: fromZonedClockTime(day, start + cell, timeZone),
    }))
  );
