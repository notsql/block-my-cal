import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { useCallback, useMemo, useRef, useState } from "react";

import { useFormat } from "@/components/use-format";
import { fromZonedClockTime } from "@/lib/zoned-clock-time";

import type { CellHandlers } from "./grid-cell";
import { GridCell } from "./grid-cell";
import { columnWidths, daysOverflow, daysSwipe } from "./grid-columns";
import { movedPoint } from "./grid-keys";
import { GridScroller } from "./grid-scroller";
import type { Range } from "./ranges";
import { addRange, intersectRanges, isCovered, removeRange } from "./ranges";
import { revealCell } from "./reveal-cell";
import type { Point } from "./use-drag-paint";
import { useDragPaint } from "./use-drag-paint";
import { useOpensAtEnd } from "./use-opens-at-end";

const MINUTES_PER_HOUR = 60;

// Picks every range in `offered`, or clears them all once they are all picked.
const toggleAll = (
  blocks: Range[],
  offered: Range[],
  allPicked: boolean
): Range[] => {
  let next = blocks;

  for (const range of offered) {
    next = allPicked ? removeRange(next, range) : addRange(next, range);
  }

  return next;
};

// A day heading that picks every offered time on the day, or clears them once all are picked.
const DayPicker = ({
  blocks,
  heading,
  offered,
  onChange,
}: {
  blocks: Range[];
  heading: string;
  offered: Range[];
  onChange: (blocks: Range[]) => void;
}) => {
  if (offered.length === 0) {
    return heading;
  }

  const allPicked = offered.every((range) => isCovered(blocks, range));

  const toggleDay = () => {
    onChange(toggleAll(blocks, offered, allPicked));
  };

  return (
    <Button
      aria-label={`${heading}, ${allPicked ? "clear" : "pick all"}`}
      className="h-7 w-full px-1 text-xs tabular-nums"
      onClick={toggleDay}
      size="sm"
      variant={allPicked ? "default" : "outline"}
    >
      {heading}
    </Button>
  );
};

// A row's time label that picks that time on every day shown, or clears it.
const RowPicker = ({
  blocks,
  offered,
  onChange,
  shown,
  time,
}: {
  blocks: Range[];
  offered: Range[];
  onChange: (blocks: Range[]) => void;
  // Short cells label the hours only.
  shown: boolean;
  time: string;
}) => {
  if (offered.length === 0) {
    return <span className={cn(!shown && "sr-only")}>{time}</span>;
  }

  const allPicked = offered.every((range) => isCovered(blocks, range));

  const toggleRow = () => {
    onChange(toggleAll(blocks, offered, allPicked));
  };

  return (
    <Button
      aria-label={`${time}, ${allPicked ? "clear" : "pick"} every day`}
      className="text-muted-foreground flex h-6 w-full justify-end rounded-sm px-1 text-xs font-normal tabular-nums pointer-coarse:h-9"
      onClick={toggleRow}
      size="sm"
      variant="ghost"
    >
      {shown ? time : null}
    </Button>
  );
};

const pointKey = (point: Point): string => `${point.col}:${point.row}`;

// Paints any time free by default; given `offered`, picks only from those times.
export const AvailabilityGrid = ({
  blocks,
  cell,
  days,
  headerTop = "top-23.25",
  label,
  nextDays,
  offered,
  onChange,
  onNextDays,
  onPreviousDays,
  previousDays,
  rows,
  scrolls = false,
  timeZone,
  tint,
}: {
  blocks: Range[];
  cell: number;
  days: string[];
  // Where the day headings pin; the default sits under the event bar.
  headerTop?: string;
  label: string;
  // The days `onNextDays` moves to, to see while sliding there.
  nextDays?: string[];
  offered?: Range[];
  onChange: (blocks: Range[]) => void;
  // Moves to the days after or before these, when there are any. With `scrolls`, a swipe
  // past the last or first day does so.
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  previousDays?: string[];
  rows: number[];
  // On a phone, runs edge to edge and scrolls sideways, two days at a time. For painting, not `offered`.
  scrolls?: boolean;
  timeZone: string;
  // The resting fill of cells that can be picked.
  tint?: string;
}) => {
  const { formatDayHeading, formatTime, timeFormat } = useFormat();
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

  // Every offered time on a day, so its heading can pick or clear them all.
  const offeredOn = (col: number): Range[] => {
    const first = spanOf({ col, row: 0 });
    const last = spanOf({ col, row: rows.length - 1 });

    return intersectRanges(offered ?? [], [
      { startsAt: first.startsAt, endsAt: last.endsAt },
    ]);
  };

  // Every day's time in a row that is on offer, so its label can pick or clear them all.
  const offeredAcross = (row: number): Range[] =>
    days
      .map((_day, col) => ({ col, row }))
      .filter((point) => isOffered(point))
      .map((point) => spanOf(point));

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

      if (scrolls) {
        revealCell(buttons.current.get(pointKey(to)));
      }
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
  const widths = columnWidths(timeFormat);
  const pansSideways =
    scrolls && daysSwipe(days, { onNextDays, onPreviousDays });

  const table = (
    <table
      aria-label={label}
      className="w-full table-fixed border-collapse select-none"
    >
      {/* The headings pin under the event bar: its 56px row, 36px tabs and 1px rule. */}
      <thead>
        <tr>
          <th
            className={cn(
              "bg-background sticky z-20",
              widths.time,
              headerTop,
              scrolls && "max-sm:relative max-sm:top-auto max-sm:p-0"
            )}
            scope="col"
          >
            <span className="sr-only">Time</span>
          </th>
          {days.map((day, col) => (
            <th
              className={cn(
                "text-muted-foreground bg-background sticky z-20 truncate py-2 text-xs font-medium tabular-nums",
                headerTop,
                scrolls && "max-sm:relative max-sm:top-auto max-sm:p-0",
                scrolls && daysOverflow(days) && widths.phoneDay
              )}
              key={day}
              scope="col"
            >
              {offered === undefined ? (
                <span className={cn(scrolls && "max-sm:sr-only")}>
                  {formatDayHeading(day)}
                </span>
              ) : (
                <DayPicker
                  blocks={blocks}
                  heading={formatDayHeading(day)}
                  offered={offeredOn(col)}
                  onChange={onChange}
                />
              )}
            </th>
          ))}
        </tr>
        {/* Room for the first time label, which sits on its line half above the row.
            It scrolls away, so the pinned headings stay compact. Picking labels rows inside them. */}
        {offered === undefined ? (
          <tr>
            <td className="h-3 p-0" colSpan={days.length + 1} />
          </tr>
        ) : null}
      </thead>
      <tbody>
        {rows.map((start, row) => {
          const onHour = start % MINUTES_PER_HOUR === 0;

          return (
            <tr key={start}>
              {offered === undefined ? (
                <th
                  className={cn(
                    "text-muted-foreground -translate-y-2 pr-2 text-right align-top text-xs font-normal tabular-nums",
                    // The label moves up inside its cell instead, so the background still
                    // covers the whole row as the days pass under it.
                    scrolls &&
                      "max-sm:bg-background max-sm:sticky max-sm:left-0 max-sm:z-20 max-sm:translate-y-0"
                  )}
                  scope="row"
                >
                  <span
                    className={cn(
                      hourly && !onHour
                        ? "sr-only"
                        : scrolls && "max-sm:relative max-sm:-top-2"
                    )}
                  >
                    {formatTime(start)}
                  </span>
                </th>
              ) : (
                // Picking labels the slot each row is, so the time sits in its row.
                <th className="p-0 pr-1" scope="row">
                  <RowPicker
                    blocks={blocks}
                    offered={offeredAcross(row)}
                    onChange={onChange}
                    shown={!hourly || onHour}
                    time={formatTime(start)}
                  />
                </th>
              )}
              {days.map((day, col) => (
                <GridCell
                  focusable={focused.col === col && focused.row === row}
                  free={isCovered(shown, spanOf({ col, row }))}
                  handlers={handlers}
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

  if (!scrolls) {
    return table;
  }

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
      days={days}
      headerTop={headerTop}
      key={days[0]}
      nextDays={nextDays}
      onNextDays={onNextDays}
      onPreviousDays={showPreviousDays}
      opensAtEnd={opensAtEnd}
      previousDays={previousDays}
    >
      {table}
    </GridScroller>
  );
};
