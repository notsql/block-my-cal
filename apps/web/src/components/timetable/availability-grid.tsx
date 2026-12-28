import { useCallback, useMemo, useRef, useState } from "react";

import { useFormat } from "@/components/use-format";
import { fromZonedClockTime } from "@/lib/zoned-clock-time";

import { BlockTime } from "./block-time";
import type { FrameCell, FrameDay, FrameRow } from "./calendar-frame";
import { CalendarFrame } from "./calendar-frame";
import { cellRuns } from "./cell-runs";
import { DayHeading } from "./day-heading";
import type { DayStates } from "./day-state";
import type { CellHandlers } from "./grid-cell";
import { GridCell } from "./grid-cell";
import { movedPoint } from "./grid-keys";
import type { Range } from "./ranges";
import { intersectRanges, isCovered } from "./ranges";
import { revealCell } from "./reveal-cell";
import { RowHeading } from "./row-heading";
import type { Point } from "./use-drag-paint";
import { useDragPaint } from "./use-drag-paint";
import { useWideTimetable } from "./use-wide-timetable";

const PAINT_ACTIONS = { clear: "clear all day", fill: "mark all day" };
const MIN_TIMED_CELL = 30;
const PICK_ACTIONS = { clear: "clear", fill: "pick all" };

const pointKey = (point: Point): string => `${point.col}:${point.row}`;

// Paints any time free by default; given `offered`, picks only from those times.
export const AvailabilityGrid = ({
  blocks,
  cell,
  days,
  dayStates,
  headerTop = "top-23.25",
  label,
  nextDays,
  offered,
  onChange,
  onNextDays,
  onPreviousDays,
  previousDays,
  rows,
  timeZone,
  tint,
}: {
  blocks: Range[];
  cell: number;
  days: string[];
  // Dots for the week row a phone shows, by day.
  dayStates?: DayStates;
  // Where the day headings pin; the default sits under the event bar.
  headerTop?: string;
  label: string;
  // The days `onNextDays` moves to, to see while sliding there.
  nextDays?: string[];
  offered?: Range[];
  onChange: (blocks: Range[]) => void;
  // Moves to the days after or before these, when there are any. On a phone, a swipe past
  // the last or first day does so.
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  previousDays?: string[];
  rows: number[];
  timeZone: string;
  // The resting fill of cells that can be picked.
  tint?: string;
}) => {
  const { formatDayHeading, formatTime } = useFormat();
  const wide = useWideTimetable();
  const [focused, setFocused] = useState<Point>({ col: 0, row: 0 });
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const spans = useMemo(
    () =>
      days.map((day) =>
        rows.map((start) => ({
          startsAt: fromZonedClockTime(day, start, timeZone),
          endsAt: fromZonedClockTime(day, start + cell, timeZone),
        }))
      ),
    [cell, days, rows, timeZone]
  );
  const spanOf = useCallback(
    (point: Point): Range => {
      const span = spans[point.col]?.[point.row];

      if (span === undefined) {
        throw new Error(`No cell at ${pointKey(point)}`);
      }

      return span;
    },
    [spans]
  );
  const isOffered = useCallback(
    (point: Point): boolean =>
      offered === undefined || isCovered(offered, spanOf(point)),
    [offered, spanOf]
  );
  const change = useCallback(
    (next: Range[]) => {
      onChange(offered === undefined ? next : intersectRanges(next, offered));
    },
    [offered, onChange]
  );
  const paint = useDragPaint({ blocks, onChange: change, spanOf });
  const shown =
    offered === undefined
      ? paint.preview
      : intersectRanges(paint.preview, offered);

  const runs = spans.map((daySpans) =>
    cellRuns(daySpans.map((span) => isCovered(shown, span)))
  );

  // The times of the block that starts at a cell, if one does.
  const blockTimeAt = (point: Point) => {
    const run = runs[point.col]?.[point.row];

    if (!run?.isFirst) {
      return null;
    }

    const startsAt = rows[run.firstRow];
    const lastStartsAt = rows[run.lastRow];

    if (startsAt === undefined || lastStartsAt === undefined) {
      return null;
    }

    const oneCell = run.firstRow === run.lastRow;

    // Too short to hold any text.
    if (oneCell && cell < MIN_TIMED_CELL) {
      return null;
    }

    return (
      <BlockTime
        oneCell={oneCell}
        time={`${formatTime(startsAt)} – ${formatTime(lastStartsAt + cell)}`}
      />
    );
  };

  // What a day's heading fills or clears: every offered time on it, or when painting every
  // row shown. A phone has no such button when painting.
  const headingSpans = (col: number): Range[] => {
    const daySpans = spans[col] ?? [];

    if (offered === undefined) {
      return wide ? daySpans : [];
    }

    const [first] = daySpans;
    const last = daySpans.at(-1);

    if (first === undefined || last === undefined) {
      return [];
    }

    return intersectRanges(offered, [
      { startsAt: first.startsAt, endsAt: last.endsAt },
    ]);
  };

  // Every day's time in a row that is on offer, so its label can pick or clear them all.
  const offeredAcross = (row: number): Range[] => {
    if (offered === undefined) {
      return [];
    }

    return days
      .map((_day, col) => spanOf({ col, row }))
      .filter((span) => isCovered(offered, span));
  };

  // Only one cell takes Tab; the arrow keys move between the rest.
  const handlers: CellHandlers = {
    onClick: (point, event) => {
      setFocused(point);

      if (!isOffered(point)) {
        return;
      }

      paint.toggle(point, event);
    },
    onKeyDown: (from, event) => {
      const to = movedPoint(event.key, from, {
        cols: days.length,
        rows: rows.length,
      });

      if (to === undefined) {
        return;
      }

      event.preventDefault();
      setFocused(to);
      buttons.current.get(pointKey(to))?.focus();
      revealCell(buttons.current.get(pointKey(to)));
    },
    onPointerDown: paint.start,
    onPointerEnter: paint.extend,
  };

  const registerButton =
    (point: Point) => (button: HTMLButtonElement | null) => {
      if (button === null) {
        buttons.current.delete(pointKey(point));
        return;
      }

      buttons.current.set(pointKey(point), button);
    };

  const renderDay = ({ col, day, isPinnedCopy, isToday }: FrameDay) => (
    <DayHeading
      actions={offered === undefined ? PAINT_ACTIONS : PICK_ACTIONS}
      blocks={blocks}
      day={day}
      isPinnedCopy={isPinnedCopy}
      isToday={isToday}
      onChange={onChange}
      spans={headingSpans(col)}
    />
  );
  const renderTime = ({ row, shown: isShown, time }: FrameRow) => (
    <RowHeading
      blocks={blocks}
      offered={offeredAcross(row)}
      onChange={onChange}
      shown={isShown}
      time={time}
    />
  );
  const renderCell = ({ col, day, lines, row, start }: FrameCell) => (
    <GridCell
      blockTime={blockTimeAt({ col, row })}
      focusable={focused.col === col && focused.row === row}
      free={isCovered(shown, spanOf({ col, row }))}
      handlers={handlers}
      joinsAbove={runs[col]?.[row]?.isFirst === false}
      label={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
      lines={lines}
      point={{ col, row }}
      ref={registerButton({ col, row })}
      tint={tint}
      unavailable={!isOffered({ col, row })}
    />
  );

  return (
    <CalendarFrame
      cell={cell}
      dayStates={dayStates}
      days={days}
      headerTop={headerTop}
      label={label}
      nextDays={nextDays}
      onNextDays={onNextDays}
      onPreviousDays={onPreviousDays}
      previousDays={previousDays}
      renderCell={renderCell}
      renderDay={renderDay}
      renderTime={renderTime}
      rows={rows}
      timeZone={timeZone}
    />
  );
};
