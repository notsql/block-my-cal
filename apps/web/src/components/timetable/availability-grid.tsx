import { cn } from "@bmc/ui/lib/utils";
import { useCallback, useMemo, useRef, useState } from "react";

import { useFormat } from "@/components/use-format";
import { fromZonedClockTime, toZonedClockTime } from "@/lib/zoned-clock-time";

import { BlockTime } from "./block-time";
import { cellRuns } from "./cell-runs";
import { DayHeading } from "./day-heading";
import type { DayStates } from "./day-state";
import type { CellHandlers } from "./grid-cell";
import { GridCell } from "./grid-cell";
import { columnWidths, daysOverflow, daysSwipe } from "./grid-columns";
import { movedPoint } from "./grid-keys";
import { GridScroller } from "./grid-scroller";
import type { Range } from "./ranges";
import { intersectRanges, isCovered } from "./ranges";
import { revealCell } from "./reveal-cell";
import { RowHeading } from "./row-heading";
import type { Point } from "./use-drag-paint";
import { useDragPaint } from "./use-drag-paint";
import { useOpensAtEnd } from "./use-opens-at-end";
import { useWideTimetable } from "./use-wide-timetable";

const MINUTES_PER_HOUR = 60;

// Collapsed table borders scroll away from pinned cells, so the lines are drawn inside them.
// A phone pins a copy of the headings instead, so the grid's own take no room there.
const HEADING_CLASS =
  "bg-background sm:after:border-b-border sticky z-20 p-1 whitespace-nowrap max-sm:relative max-sm:top-auto max-sm:p-0 sm:after:absolute sm:after:inset-x-0 sm:after:bottom-0 sm:after:border-b";
const COLUMN_RULE =
  "sm:before:border-l-grid-line sm:before:absolute sm:before:inset-y-0 sm:before:left-0 sm:before:border-l";

const PAINT_ACTIONS = { clear: "clear all day", fill: "mark all day" };
const PICK_ACTIONS = { clear: "clear", fill: "pick all" };

const pointKey = (point: Point): string => `${point.col}:${point.row}`;

// Paints any time free by default; given `offered`, picks only from those times. It fills its
// container, which draws the outer edges from sm up; a phone shows two days at a time.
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
  const { formatDayHeading, formatRowTime, formatTime, timeFormat } =
    useFormat();
  const wide = useWideTimetable();
  const { opensAtEnd, swipeBack } = useOpensAtEnd(days[0]);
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
  const [today] = toZonedClockTime(new Date(), timeZone).split("T");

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

    return (
      <BlockTime
        oneCell={run.firstRow === run.lastRow}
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

  const dayHeading = (day: string, col: number, isPinnedCopy = false) => (
    <DayHeading
      actions={offered === undefined ? PAINT_ACTIONS : PICK_ACTIONS}
      blocks={blocks}
      day={day}
      isPinnedCopy={isPinnedCopy}
      isToday={day === today}
      onChange={onChange}
      spans={headingSpans(col)}
    />
  );
  const pinnedDayHeading = (day: string, col: number) =>
    dayHeading(day, col, true);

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

  // Short cells label the hours only; the rest keep their time for screen readers.
  const hourly = MINUTES_PER_HOUR % cell === 0;
  const widths = columnWidths(hourly, timeFormat);
  const pansSideways = daysSwipe(days, { onNextDays, onPreviousDays });

  const table = (
    <table
      aria-label={label}
      className="w-full table-fixed border-collapse select-none"
    >
      <thead>
        <tr>
          <th className={cn(HEADING_CLASS, headerTop, widths.time)} scope="col">
            <span className="sr-only">Time</span>
          </th>
          {days.map((day, col) => (
            <th
              aria-current={day === today ? "date" : undefined}
              className={cn(
                HEADING_CLASS,
                COLUMN_RULE,
                headerTop,
                daysOverflow(days) && widths.phoneDay
              )}
              key={day}
              scope="col"
            >
              <div className="flex h-8 items-center justify-center max-sm:not-focus-within:sr-only">
                {dayHeading(day, col)}
              </div>
            </th>
          ))}
        </tr>
        {/* Room for the first time label, which sits on its line half above the row.
            It scrolls away, so the pinned headings stay compact. */}
        <tr>
          <td className="h-3 p-0 max-sm:h-2" />
          {days.map((day) => (
            <td
              className="border-l-grid-line max-sm:last:border-r-grid-line border-l p-0 max-sm:last:border-r"
              key={day}
            />
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((start, row) => {
          const onHour = start % MINUTES_PER_HOUR === 0;

          return (
            <tr key={start}>
              <th
                // On a phone the background covers the days as they pass under it.
                className="text-muted-foreground max-sm:bg-background relative p-0 text-right align-top text-xs font-normal tabular-nums max-sm:sticky max-sm:left-0 max-sm:z-20"
                scope="row"
              >
                <RowHeading
                  blocks={blocks}
                  offered={offeredAcross(row)}
                  onChange={onChange}
                  shown={!hourly || onHour}
                  time={formatRowTime(start)}
                />
              </th>
              {days.map((day, col) => (
                <GridCell
                  blockTime={blockTimeAt({ col, row })}
                  focusable={focused.col === col && focused.row === row}
                  free={isCovered(shown, spanOf({ col, row }))}
                  handlers={handlers}
                  joinsAbove={runs[col]?.[row]?.isFirst === false}
                  key={day}
                  label={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
                  lastCol={col === days.length - 1}
                  lastRow={row === rows.length - 1}
                  onHour={onHour}
                  pansSideways={pansSideways}
                  point={{ col, row }}
                  ref={registerButton({ col, row })}
                  tint={tint}
                  unavailable={!isOffered({ col, row })}
                />
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  const showPreviousDays =
    onPreviousDays === undefined
      ? undefined
      : () => {
          swipeBack();
          onPreviousDays();
        };

  // Keyed by its first day, so another week starts afresh rather than scrolled part way.
  return (
    <GridScroller
      dayHeading={pinnedDayHeading}
      dayStates={dayStates}
      days={days}
      headerTop={headerTop}
      key={days[0]}
      nextDays={nextDays}
      onNextDays={onNextDays}
      onPreviousDays={showPreviousDays}
      opensAtEnd={opensAtEnd}
      previousDays={previousDays}
      widths={widths}
    >
      {table}
    </GridScroller>
  );
};
