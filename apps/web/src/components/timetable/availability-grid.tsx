import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { useCallback, useMemo, useRef, useState } from "react";

import { useFormat } from "@/components/use-format";
import { toCalendarDay } from "@/lib/format";
import { fromZonedClockTime, toZonedClockTime } from "@/lib/zoned-clock-time";

import { BlockTime } from "./block-time";
import { cellRuns } from "./cell-runs";
import { DayMarker } from "./day-marker";
import type { CellHandlers } from "./grid-cell";
import { GridCell } from "./grid-cell";
import {
  daysOverflow,
  daysSwipe,
  paintingWidths,
  pickingTimeWidth,
} from "./grid-columns";
import { movedPoint } from "./grid-keys";
import { GridScroller } from "./grid-scroller";
import type { Range } from "./ranges";
import { addRange, intersectRanges, isCovered, removeRange } from "./ranges";
import { revealCell } from "./reveal-cell";
import type { Point } from "./use-drag-paint";
import { useDragPaint } from "./use-drag-paint";
import { useOpensAtEnd } from "./use-opens-at-end";
import { useWideTimetable } from "./use-wide-timetable";

const MINUTES_PER_HOUR = 60;

// Collapsed table borders scroll away from pinned cells, so these are drawn inside them.
const HEADING_RULE =
  "after:border-b-border after:absolute after:inset-x-0 after:bottom-0 after:border-b";
const COLUMN_RULE =
  "before:border-l-grid-line before:absolute before:inset-y-0 before:left-0 before:border-l";
// A phone pins a copy of the headings instead, so the grid's own take no room there.
const PHONE_HEADING = "relative top-auto p-0";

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

// Paints any time free by default, on a phone edge to edge and two days at a time; given
// `offered`, picks only from those times.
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
  // Moves to the days after or before these, when there are any. When painting on a phone,
  // a swipe past the last or first day does so.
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

  const painting = offered === undefined;
  const runs = painting
    ? spans.map((daySpans) =>
        cellRuns(daySpans.map((span) => isCovered(shown, span)))
      )
    : [];

  const today = painting
    ? toZonedClockTime(new Date(), timeZone).split("T")[0]
    : undefined;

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

  const dayHeading = (day: string, col: number) => {
    const heading = formatDayHeading(day);

    if (offered !== undefined) {
      return (
        <DayPicker
          blocks={blocks}
          heading={heading}
          offered={offeredOn(col)}
          onChange={onChange}
        />
      );
    }

    if (wide) {
      return (
        <DayMarker
          blocks={blocks}
          day={day}
          heading={heading}
          isToday={day === today}
          onChange={onChange}
          spans={spans[col] ?? []}
        />
      );
    }

    return <span className="sr-only">{toCalendarDay(day)}</span>;
  };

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

      if (painting) {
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
  const widths = paintingWidths(hourly, timeFormat);
  // On a wide screen, the panel a painting grid fills draws its outer edges.
  const drawsEdges = !(painting && wide);
  const pansSideways =
    painting && daysSwipe(days, { onNextDays, onPreviousDays });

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
              painting ? widths.time : pickingTimeWidth(timeFormat),
              headerTop,
              painting && (wide ? HEADING_RULE : PHONE_HEADING)
            )}
            scope="col"
          >
            <span className="sr-only">Time</span>
          </th>
          {days.map((day, col) => (
            <th
              aria-current={day === today ? "date" : undefined}
              className={cn(
                "text-muted-foreground bg-background sticky z-20 truncate py-2 text-xs font-medium tabular-nums",
                headerTop,
                painting &&
                  (wide
                    ? // Room for the button's focus ring.
                      cn(
                        "overflow-visible px-1 py-1",
                        HEADING_RULE,
                        COLUMN_RULE
                      )
                    : PHONE_HEADING),
                painting && daysOverflow(days) && widths.phoneDay
              )}
              key={day}
              scope="col"
            >
              {dayHeading(day, col)}
            </th>
          ))}
        </tr>
        {/* Room for the first time label, which sits on its line half above the row.
            It scrolls away, so the pinned headings stay compact. Picking labels rows inside them. */}
        {painting ? (
          <tr>
            <td className="h-3 p-0 max-sm:h-2" />
            {days.map((day) => (
              <td
                className="border-l-grid-line max-sm:last:border-r-grid-line border-l p-0 max-sm:last:border-r"
                key={day}
              />
            ))}
          </tr>
        ) : null}
      </thead>
      <tbody>
        {rows.map((start, row) => {
          const onHour = start % MINUTES_PER_HOUR === 0;

          return (
            <tr key={start}>
              {painting ? (
                <th
                  // On a phone the label moves up inside its cell instead, so the background
                  // still covers the whole row as the days pass under it.
                  className="text-muted-foreground max-sm:bg-background -translate-y-2 pr-1 text-right align-top text-xs font-normal tabular-nums max-sm:sticky max-sm:left-0 max-sm:z-20 max-sm:translate-y-0"
                  scope="row"
                >
                  <span
                    className={cn(
                      hourly && !onHour
                        ? "sr-only"
                        : "max-sm:relative max-sm:-top-2"
                    )}
                  >
                    {formatRowTime(start)}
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
                  blockTime={blockTimeAt({ col, row })}
                  focusable={focused.col === col && focused.row === row}
                  free={isCovered(shown, spanOf({ col, row }))}
                  handlers={handlers}
                  joinsAbove={runs[col]?.[row]?.isFirst === false}
                  key={day}
                  label={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
                  lastCol={drawsEdges && col === days.length - 1}
                  lastRow={drawsEdges && row === rows.length - 1}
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

  if (!painting) {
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
      today={today}
      widths={widths}
    >
      {table}
    </GridScroller>
  );
};
