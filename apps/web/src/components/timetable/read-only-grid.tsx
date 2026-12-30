import { useMemo } from "react";

import { useFormat } from "@/components/use-format";

import type { FrameCell, FrameDay } from "./calendar-frame";
import { CalendarFrame } from "./calendar-frame";
import { cellRuns } from "./cell-runs";
import { cellSpans } from "./cell-spans";
import { DayFace } from "./day-face";
import type { Range } from "./ranges";
import { isCovered } from "./ranges";
import { ReadOnlyCell } from "./read-only-cell";
import { runTime } from "./run-time";

const renderDay = ({ day, isToday }: FrameDay) => (
  <DayFace day={day} isToday={isToday} />
);

// Someone's free time, to look at but not to change.
export const ReadOnlyGrid = ({
  blocks,
  cell,
  days,
  headerTop,
  label,
  nextDays,
  onNextDays,
  onPreviousDays,
  previousDays,
  rows,
  timeZone,
}: {
  blocks: Range[];
  cell: number;
  days: string[];
  // Where the day headings pin.
  headerTop: string;
  label: string;
  // The days `onNextDays` moves to, to see while sliding there.
  nextDays?: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  previousDays?: string[];
  rows: number[];
  timeZone: string;
}) => {
  const { formatDayHeading, formatTime } = useFormat();
  const runs = useMemo(
    () =>
      cellSpans({ cell, days, rows, timeZone }).map((daySpans) =>
        cellRuns(daySpans.map((span) => isCovered(blocks, span)))
      ),
    [blocks, cell, days, rows, timeZone]
  );

  const renderCell = ({ col, day, lines, row, start }: FrameCell) => {
    const run = runs[col]?.[row];

    return (
      <ReadOnlyCell
        label={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
        lines={lines}
        run={run}
        time={
          run === undefined ? null : runTime(run, { cell, formatTime, rows })
        }
      />
    );
  };

  return (
    <CalendarFrame
      cell={cell}
      days={days}
      headerTop={headerTop}
      label={label}
      nextDays={nextDays}
      onNextDays={onNextDays}
      onPreviousDays={onPreviousDays}
      previousDays={previousDays}
      renderCell={renderCell}
      renderDay={renderDay}
      rows={rows}
      timeZone={timeZone}
    />
  );
};
