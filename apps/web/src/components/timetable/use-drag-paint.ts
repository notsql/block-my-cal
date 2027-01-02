import type { MouseEvent, PointerEvent } from "react";
import { useEffect, useRef, useState } from "react";

import type { Range } from "./ranges";
import { addRange, removeRange } from "./ranges";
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

export type SpanOf = (point: Point) => Range;

const isBetween = (at: number, one: number, other: number): boolean =>
  at >= Math.min(one, other) && at <= Math.max(one, other);

const isInBox = ({ anchor, current }: Drag, { col, row }: Point): boolean =>
  isBetween(col, anchor.col, current.col) &&
  isBetween(row, anchor.row, current.row);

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

// A mouse or pen drags out a box; a finger scrolls instead. Where the grid scrolls sideways, a
// pen that sets off sideways scrolls it too.
export const useDragPaint = ({
  blocks,
  isMarked,
  onChange,
  pansSideways,
  spanOf,
}: {
  blocks: Range[];
  isMarked: (point: Point) => boolean;
  onChange: (blocks: Range[]) => void;
  pansSideways: boolean;
  spanOf: SpanOf;
}) => {
  const [drag, setDrag] = useState<Drag | null>(null);
  const pointerType = useRef<string | null>(null);
  const from = useRef({ x: 0, y: 0 });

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
    // The cells let touches scroll, which a pen's drag counts as.
    const keepFromScrolling = (event: TouchEvent) => {
      const [touch] = Array.from(event.touches);
      const isPan =
        pansSideways &&
        touch !== undefined &&
        headsSideways(
          touch.clientX - from.current.x,
          touch.clientY - from.current.y
        );

      if (!isPan && event.cancelable) {
        event.preventDefault();
      }
    };
    window.addEventListener("pointerup", commit);
    window.addEventListener("pointercancel", abandon);
    window.addEventListener("touchmove", keepFromScrolling, { passive: false });

    return () => {
      window.removeEventListener("pointerup", commit);
      window.removeEventListener("pointercancel", abandon);
      window.removeEventListener("touchmove", keepFromScrolling);
    };
  }, [blocks, drag, onChange, pansSideways, spanOf]);

  const start = (point: Point, event: PointerEvent) => {
    pointerType.current = event.pointerType;

    if (event.button !== 0) {
      return;
    }

    from.current = { x: event.clientX, y: event.clientY };
    setDrag({ anchor: point, current: point, fill: !isMarked(point) });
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

    onChange(
      isMarked(point)
        ? removeRange(blocks, spanOf(point))
        : addRange(blocks, spanOf(point))
    );
  };

  // Whether a cell is in the box being filled, which sets once the drag ends.
  const isPainting = (point: Point): boolean =>
    drag?.fill === true && isInBox(drag, point);

  return {
    extend,
    isPainting,
    preview: drag === null ? blocks : paint(blocks, drag, spanOf),
    start,
    toggle,
  };
};
