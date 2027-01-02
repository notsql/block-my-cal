import type { PointerEvent } from "react";
import { useCallback, useMemo, useRef } from "react";

import { useFormat } from "@/components/use-format";

import { BlockHandle } from "./block-handle";
import { BlockTime } from "./block-time";
import type { FrameCell, FrameDay, FrameRow } from "./calendar-frame";
import { CalendarFrame } from "./calendar-frame";
import {
  cellParts,
  isAllMarked,
  marksAround,
  shownSpan,
  tappedRanges,
} from "./cell-parts";
import type { CellRun } from "./cell-runs";
import { cellRuns } from "./cell-runs";
import { cellSpans } from "./cell-spans";
import { DayHeading } from "./day-heading";
import type { DayStates } from "./day-state";
import type { CellHandlers } from "./grid-cell";
import { GridCell } from "./grid-cell";
import { daysSwipe } from "./grid-columns";
import { movedPoint } from "./grid-keys";
import { pointKey } from "./point-key";
import type { Range } from "./ranges";
import { intersectRanges, mergeRanges, removeRange } from "./ranges";
import { revealCell } from "./reveal-cell";
import { RowHeading } from "./row-heading";
import { runTime } from "./run-time";
import { useDayStrip } from "./use-day-strip";
import type { Point } from "./use-drag-paint";
import { useDragPaint } from "./use-drag-paint";
import { BlockEdge, useResizeBlock } from "./use-resize-block";
import type { Block } from "./use-selected-block";
import { useSelectedBlock } from "./use-selected-block";
import { useTabStop } from "./use-tab-stop";
import { useTap } from "./use-tap";
import { useWideTimetable } from "./use-wide-timetable";

const PAINT_ACTIONS = { clear: "clear all day", fill: "mark all day" };
const PICK_ACTIONS = { clear: "clear", fill: "pick all" };

// Paints any time free by default; given `offered`, picks only from those times, where a cell
// stands for as much of it as is on offer. A mouse or pen drags out a box, while a finger taps a block to select it and drags the handles on its edges.
export const AvailabilityGrid = ({
  blocks,
  cell,
  days,
  dayStates,
  headerTop = "top-23.25",
  interviewMinutes,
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
  // How much a finger's tap on an unmarked cell marks; left out, the cell alone.
  interviewMinutes?: number;
  label: string;
  // The days `onNextDays` moves to, which a phone scrolls on into.
  nextDays?: string[];
  offered?: Range[];
  onChange: (blocks: Range[]) => void;
  // Moves to the days after or before these, when there are any. On a phone, scrolling on to
  // them does so.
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
  const { before, strip } = useDayStrip({ days, nextDays, previousDays });
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const { moveTabStop, tabStop } = useTabStop({ before, days, strip }, buttons);

  const spans = useMemo(
    () => cellSpans({ cell, days: strip, rows, timeZone }),
    [cell, strip, rows, timeZone]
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
  const parts = useMemo(() => cellParts(spans, offered), [spans, offered]);
  const partsOf = ({ col, row }: Point): Range[] => parts[col]?.[row] ?? [];
  const isOffered = (point: Point): boolean => partsOf(point).length > 0;
  const change = useCallback(
    (next: Range[]) => {
      onChange(offered === undefined ? next : intersectRanges(next, offered));
    },
    [offered, onChange]
  );
  const paint = useDragPaint({
    blocks,
    isMarked: (point) => isAllMarked(blocks, partsOf(point)),
    onChange: change,
    pansSideways: !wide && daysSwipe(days, { onNextDays, onPreviousDays }),
    spanOf,
  });
  const resize = useResizeBlock({ blocks, onChange: change, spanOf });
  const tap = useTap(strip[0]);
  const preview = resize.preview ?? paint.preview;
  const shown =
    offered === undefined
      ? mergeRanges(preview)
      : intersectRanges(preview, offered);

  const isUnbrokenAt = (instant: Date): boolean =>
    shown.some(
      ({ endsAt, startsAt }) => startsAt < instant && instant < endsAt
    );
  const runs = spans.map((daySpans, col) =>
    cellRuns(
      daySpans.map((_span, row) => isAllMarked(shown, partsOf({ col, row }))),
      daySpans.map(({ startsAt }) => isUnbrokenAt(startsAt))
    )
  );

  // What is marked in a block, as it is when picking from what is on offer. When painting, only
  // the cells marked in full count.
  const marksIn = (col: number, { firstRow, lastRow }: CellRun): Range[] => {
    const covered = {
      startsAt: spanOf({ col, row: firstRow }).startsAt,
      endsAt: spanOf({ col, row: lastRow }).endsAt,
    };
    const limits =
      offered === undefined ? [covered] : shownSpan(spans[col] ?? []);

    return marksAround(intersectRanges(shown, limits), covered);
  };

  const { deselect, select, selected } = useSelectedBlock(spans, runs);

  // Its block has gone, or its days have.
  if (selected === null && resize.resizing !== null) {
    resize.cancel();
  }

  // Marks a cell, selects the block it is in, or clears that block once it is selected.
  const tapCell = (point: Point) => {
    const run = runs[point.col]?.[point.row];

    if (run === undefined) {
      const tapped = tappedRanges({
        interviewMinutes,
        parts: partsOf(point),
        span: spanOf(point),
        stretches: offered ?? shownSpan(spans[point.col] ?? []),
      });

      change(mergeRanges([...blocks, ...tapped]));
      select(point);
      return;
    }

    if (selected?.col !== point.col || selected.run.firstRow !== run.firstRow) {
      select(point);
      return;
    }

    change(marksIn(point.col, run).reduce(removeRange, blocks));
    deselect();
  };

  const startResize = (edge: BlockEdge, event: PointerEvent) => {
    if (selected === null) {
      return;
    }

    const { col, run } = selected;
    const marks = marksIn(col, run);
    const [first] = marks;
    const last = marks.at(-1);

    if (first === undefined || last === undefined) {
      return;
    }

    // Known by the end that stays put, so it is still selected afterwards.
    select({ col, row: edge === BlockEdge.Start ? run.lastRow : run.firstRow });
    resize.start(
      edge,
      selected,
      { startsAt: first.startsAt, endsAt: last.endsAt },
      event
    );
  };

  const edgeRow = (edge: BlockEdge, block: Block | null) =>
    edge === BlockEdge.Start ? block?.run.firstRow : block?.run.lastRow;

  const handleAt = (edge: BlockEdge, { col, row }: Point) => {
    if (selected?.col !== col) {
      return null;
    }

    const hasButton = edgeRow(edge, resize.resizing ?? selected) === row;
    const hasGrip = edgeRow(edge, selected) === row;

    if (!(hasButton || hasGrip)) {
      return null;
    }

    return (
      <BlockHandle
        atLimit={row === (edge === BlockEdge.Start ? 0 : rows.length - 1)}
        edge={edge}
        hasButton={hasButton}
        hasGrip={hasGrip}
        isResizing={resize.resizing !== null}
        onStart={startResize}
      />
    );
  };

  // The times of the block that starts at a cell, if one does.
  const blockTimeAt = (point: Point) => {
    const run = runs[point.col]?.[point.row];

    if (!run?.isFirst) {
      return null;
    }

    const time = runTime(run, marksIn(point.col, run), {
      cell,
      formatTime,
      timeZone,
    });

    if (time === null) {
      return null;
    }

    return <BlockTime oneCell={run.firstRow === run.lastRow} time={time} />;
  };

  // What a day's heading fills or clears: every offered time on it, or when painting every
  // row shown. A phone has no such button when painting.
  const headingSpans = (col: number): Range[] => {
    const daySpans = spans[col] ?? [];

    if (offered === undefined) {
      return wide ? daySpans : [];
    }

    return intersectRanges(offered, shownSpan(daySpans));
  };

  // This week's time in a row that is on offer, so its label can pick or clear them all.
  const offeredAcross = (row: number): Range[] => {
    if (offered === undefined) {
      return [];
    }

    return days.flatMap((_day, index) => partsOf({ col: before + index, row }));
  };

  // Only one cell takes Tab; the arrow keys move between the rest.
  const handlers: CellHandlers = {
    onClick: (point, event) => {
      moveTabStop(point);

      if (!isOffered(point)) {
        return;
      }

      // The keyboard's clicks have no detail.
      if (event.detail === 0 || !tap.isTouch()) {
        paint.toggle(point, event);
        return;
      }

      if (tap.isTap()) {
        tapCell(point);
      }
    },
    onKeyDown: (from, event) => {
      const to = movedPoint(event.key, from, {
        cols: strip.length,
        rows: rows.length,
      });

      if (to === undefined) {
        return;
      }

      event.preventDefault();
      moveTabStop(to);
      buttons.current.get(pointKey(to))?.focus();
      revealCell(buttons.current.get(pointKey(to)));
    },
    onPointerDown: (point, event) => {
      tap.start(event);

      if (event.pointerType !== "touch") {
        paint.start(point, event);
      }
    },
    onPointerEnter: paint.extend,
    onPointerMove: tap.follow,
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
      endHandle={handleAt(BlockEdge.End, { col, row })}
      focusable={tabStop.col === col && tabStop.row === row}
      free={runs[col]?.[row] !== undefined}
      handlers={handlers}
      isPainting={paint.isPainting({ col, row })}
      joinsAbove={runs[col]?.[row]?.isFirst === false}
      label={`${formatDayHeading(day)}, ${formatTime(start)} to ${formatTime(start + cell)}`}
      lines={lines}
      point={{ col, row }}
      ref={registerButton({ col, row })}
      startHandle={handleAt(BlockEdge.Start, { col, row })}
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
