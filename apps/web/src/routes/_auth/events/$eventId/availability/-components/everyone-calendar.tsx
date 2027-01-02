import type {
  FrameCell,
  FrameDay,
} from "@/components/timetable/calendar-frame";
import { CalendarFrame } from "@/components/timetable/calendar-frame";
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

// Everyone's times on the event's days, shaded by how many of them are free.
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

  const byDay = cellSpans({ cell, days, rows, timeZone }).map((spans) =>
    compareAvailability(blocks, spans, checked)
  );

  const renderCell = ({ col, day, lines, row, start }: FrameCell) => {
    const comparison = byDay[col];
    const level = comparison?.levels[row] ?? 0;
    const free = people.filter((_, index) => comparison?.people[index]?.[row]);

    return (
      <EveryoneCell
        everyoneFree={
          comparison?.everyone[row] === true && checked.every(Boolean)
        }
        joinsAbove={level > 0 && level === comparison?.levels[row - 1]}
        level={level}
        lines={lines}
        names={free.map(({ name }) => name)}
        time={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
      />
    );
  };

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
