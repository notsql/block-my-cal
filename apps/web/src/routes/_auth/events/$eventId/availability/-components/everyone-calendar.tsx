import type {
  FrameCell,
  FrameDay,
} from "@/components/timetable/calendar-frame";
import { CalendarFrame } from "@/components/timetable/calendar-frame";
import { cellRuns } from "@/components/timetable/cell-runs";
import { cellSpans } from "@/components/timetable/cell-spans";
import { DayFace } from "@/components/timetable/day-face";
import type { Range } from "@/components/timetable/ranges";
import { useFormat } from "@/components/use-format";

import { compareAvailability } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneCell } from "./everyone-cell";

const renderDay = ({ day, isToday }: FrameDay) => (
  <DayFace day={day} isToday={isToday} />
);

// Everyone's times on the event's days: a bar each down the hours they are free.
export const EveryoneCalendar = ({
  blocks,
  cell,
  checked,
  days,
  nextDays,
  onNextDays,
  onPreviousDays,
  opensOn,
  people,
  previousDays,
  rows,
  timeZone,
}: {
  // Each person's saved times, in the order of `people`.
  blocks: Range[][];
  cell: number;
  // Whether each person is on show, in the order of `people`.
  checked: boolean[];
  days: string[];
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  opensOn: string;
  people: ComparisonPerson[];
  previousDays?: string[];
  rows: number[];
  timeZone: string;
}) => {
  const { formatDayHeading, formatTime } = useFormat();

  const byDay = cellSpans({ cell, days, rows, timeZone }).map((spans) => {
    const comparison = compareAvailability(blocks, spans, checked);

    return {
      everyone: comparison.everyone,
      runs: comparison.people.map((marked) => cellRuns(marked)),
    };
  });

  const renderCell = ({ col, day, lines, row, start }: FrameCell) => (
    <EveryoneCell
      checked={checked}
      isTinted={byDay[col]?.everyone[row] === true}
      lines={lines}
      people={people}
      row={row}
      runs={byDay[col]?.runs.map((runs) => runs[row]) ?? []}
      time={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
    />
  );

  return (
    <CalendarFrame
      cell={cell}
      days={days}
      headerTop="top-23.25 sm:top-0"
      label="Everyone's availability"
      nextDays={nextDays}
      onNextDays={onNextDays}
      onPreviousDays={onPreviousDays}
      opensOn={opensOn}
      previousDays={previousDays}
      renderCell={renderCell}
      renderDay={renderDay}
      rows={rows}
      timeZone={timeZone}
    />
  );
};
