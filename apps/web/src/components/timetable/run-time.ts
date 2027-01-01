import type { Format } from "@/lib/format";
import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";

import type { CellRun } from "./cell-runs";
import type { Range } from "./ranges";

const MIN_TIMED_CELL = 30;

// A block's times, "09:00 – 10:00"; null when it is too short to hold any text.
export const runTime = (
  run: CellRun,
  // What is marked in it: more than one range only where a gap falls inside a cell.
  marks: Range[],
  {
    cell,
    formatTime,
    timeZone,
  }: { cell: number; formatTime: Format["formatTime"]; timeZone: string }
): string | null => {
  if (run.firstRow === run.lastRow && cell < MIN_TIMED_CELL) {
    return null;
  }

  const clock = (instant: Date): string => {
    const [, time = ""] = toZonedClockTime(instant, timeZone).split("T");

    return formatTime(minutesOfDay(time));
  };

  return marks
    .map(({ endsAt, startsAt }) => `${clock(startsAt)} – ${clock(endsAt)}`)
    .join(", ");
};
