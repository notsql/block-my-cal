import type { MouseEvent, PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";

import type { Range } from "./ranges";
import { addRange, isCovered, removeRange } from "./ranges";
import { headsSideways } from "./sideways";

export interface Point {
  col: number;
  row: number;
}

interface Drag {
  anchor: Point;
  current: Point;
  fill: boolean;
}

type SpanOf = (point: Point) => Range;

// Each day in the box gets one unbroken span, from its top cell to its bottom one.
const paint = (blocks: Range[], drag: Drag, spanOf: SpanOf): Range[] => {
  const top = Math.min(drag.anchor.row, drag.current.row);
  const bottom = Math.max(drag.anchor.row, drag.current.row);
  const left = Math.min(drag.anchor.col, drag.current.col);
  const right = Math.max(drag.anchor.col, drag.current.col);
  let painted = blocks;

  for (let col = left; col <= right; col += 1) {
    const span = {
      startsAt: spanOf({ col, row: top }).startsAt,
      endsAt: spanOf({ col, row: bottom }).endsAt,
    };
    painted = drag.fill ? addRange(painted, span) : removeRange(painted, span);
  }

  return painted;
};

// The cell under a finger. A finger stays captured by the cell it started on, so the cells
// it moves over never hear about it; each cell carries its place for this lookup instead.
const pointAt = (x: number, y: number): Point | null => {
  const found = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-col][data-row]");

  if (!found) {
    return null;
  }

  return { col: Number(found.dataset.col), row: Number(found.dataset.row) };
};

// A mouse, pen or finger drags out a box. The cells take touch for themselves, so the page
// scrolls from the time column and around the grid instead. Where the grid scrolls sideways,
// a finger that sets off sideways is a swipe and paints nothing, whether or not the
// browser takes it over and cancels the drag.
export const useDragPaint = ({
  blocks,
  onChange,
  spanOf,
}: {
  blocks: Range[];
  onChange: (blocks: Range[]) => void;
  spanOf: SpanOf;
}) => {
  const [drag, setDrag] = useState<Drag | null>(null);
  const pointerType = useRef<string | null>(null);
  // Where a finger landed, until it is clear whether it is swiping or painting.
  const undecidedFrom = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (drag === null) {
      return;
    }

    const commit = () => {
      onChange(paint(blocks, drag, spanOf));
      setDrag(null);
    };
    const abandon = () => {
      setDrag(null);
    };
    const follow = (event: globalThis.PointerEvent) => {
      if (event.pointerType !== "touch") {
        return;
      }

      if (undecidedFrom.current !== null) {
        const sideways = headsSideways(
          event.clientX - undecidedFrom.current.x,
          event.clientY - undecidedFrom.current.y
        );

        if (sideways) {
          abandon();
          return;
        }

        if (sideways === false) {
          undecidedFrom.current = null;
        }
      }

      const point = pointAt(event.clientX, event.clientY);

      if (point !== null) {
        setDrag((current) =>
          current === null ? null : { ...current, current: point }
        );
      }
    };
    window.addEventListener("pointerup", commit);
    window.addEventListener("pointercancel", abandon);
    window.addEventListener("pointermove", follow);

    return () => {
      window.removeEventListener("pointerup", commit);
      window.removeEventListener("pointercancel", abandon);
      window.removeEventListener("pointermove", follow);
    };
  }, [blocks, drag, onChange, spanOf]);

  const start = (point: Point, event: PointerEvent) => {
    pointerType.current = event.pointerType;

    if (event.button !== 0) {
      return;
    }

    const swipes =
      event.pointerType === "touch" &&
      getComputedStyle(event.currentTarget).touchAction === "pan-x";
    undecidedFrom.current = swipes
      ? { x: event.clientX, y: event.clientY }
      : null;
    setDrag({
      anchor: point,
      current: point,
      fill: !isCovered(blocks, spanOf(point)),
    });
  };

  const extend = (point: Point) => {
    setDrag((current) =>
      current === null ? null : { ...current, current: point }
    );
  };

  // A click from a pointer is the end of a drag already painted; the keyboard toggles here.
  const toggle = (point: Point, event: MouseEvent) => {
    const fromDrag = event.detail > 0 && pointerType.current !== null;

    if (fromDrag) {
      return;
    }

    const span = spanOf(point);
    onChange(
      isCovered(blocks, span)
        ? removeRange(blocks, span)
        : addRange(blocks, span)
    );
  };

  return {
    extend,
    preview: drag === null ? blocks : paint(blocks, drag, spanOf),
    start,
    toggle,
  };
};
