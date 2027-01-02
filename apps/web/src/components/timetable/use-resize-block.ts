import type { PointerEvent } from "react";
import { useEffect, useState } from "react";

import type { Range } from "./ranges";
import { addRange, removeRange } from "./ranges";
import { SETTLED_PX } from "./sideways";
import type { SpanOf } from "./use-drag-paint";
import type { Block } from "./use-selected-block";

export const BlockEdge = { End: "end", Start: "start" } as const;
export type BlockEdge = (typeof BlockEdge)[keyof typeof BlockEdge];

interface Resize {
  // As it was when the drag began.
  block: Block;
  edge: BlockEdge;
  // What is marked in it, which may start or end part way through a cell.
  extent: Range;
  hasMoved: boolean;
  pointerId: number;
  // The row the edge has been dragged to.
  row: number;
  x: number;
  y: number;
}

// A finger stays captured by the handle it started on, so the cells it moves over never hear
// about it; each cell carries its place for this lookup instead.
const rowAt = (x: number, y: number): number | null => {
  const found = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-col][data-row]");

  return found ? Number(found.dataset.row) : null;
};

const followed = (
  resize: Resize,
  { clientX, clientY }: globalThis.PointerEvent
): Resize => {
  const hasMoved =
    resize.hasMoved ||
    Math.hypot(clientX - resize.x, clientY - resize.y) > SETTLED_PX;

  if (!hasMoved) {
    return resize;
  }

  const row = rowAt(clientX, clientY) ?? resize.row;

  // The same object, so that moving within a row redraws nothing.
  if (resize.hasMoved && row === resize.row) {
    return resize;
  }

  return { ...resize, hasMoved, row };
};

// The rows the block now covers, always one at least.
const resizedRows = ({ block: { run }, edge, row }: Resize) =>
  edge === BlockEdge.Start
    ? { first: Math.min(row, run.lastRow), last: run.lastRow }
    : { first: run.firstRow, last: Math.max(row, run.firstRow) };

const resized = (blocks: Range[], resize: Resize, spanOf: SpanOf): Range[] => {
  const { block, edge, extent } = resize;
  const { first, last } = resizedRows(resize);

  // The edge that stays put keeps its own time.
  return addRange(
    removeRange(blocks, extent),
    edge === BlockEdge.Start
      ? {
          startsAt: spanOf({ col: block.col, row: first }).startsAt,
          endsAt: extent.endsAt,
        }
      : {
          startsAt: extent.startsAt,
          endsAt: spanOf({ col: block.col, row: last }).endsAt,
        }
  );
};

// Makes a block longer or shorter by dragging a handle on one of its edges.
export const useResizeBlock = ({
  blocks,
  onChange,
  spanOf,
}: {
  blocks: Range[];
  onChange: (blocks: Range[]) => void;
  spanOf: SpanOf;
}) => {
  const [resize, setResize] = useState<Resize | null>(null);

  useEffect(() => {
    if (resize === null) {
      return;
    }

    const isOther = (event: globalThis.PointerEvent) =>
      event.pointerId !== resize.pointerId;
    const follow = (event: globalThis.PointerEvent) => {
      if (!isOther(event)) {
        setResize(followed(resize, event));
      }
    };
    const commit = (event: globalThis.PointerEvent) => {
      if (isOther(event)) {
        return;
      }

      const last = followed(resize, event);
      const { run } = resize.block;
      const rows = resizedRows(last);
      setResize(null);

      if (rows.first !== run.firstRow || rows.last !== run.lastRow) {
        onChange(resized(blocks, last, spanOf));
      }
    };
    const abandon = (event: globalThis.PointerEvent) => {
      if (!isOther(event)) {
        setResize(null);
      }
    };
    window.addEventListener("pointermove", follow);
    window.addEventListener("pointerup", commit);
    window.addEventListener("pointercancel", abandon);

    return () => {
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", commit);
      window.removeEventListener("pointercancel", abandon);
    };
  }, [blocks, onChange, resize, spanOf]);

  const start = (
    edge: BlockEdge,
    block: Block,
    extent: Range,
    event: PointerEvent
  ) => {
    const { firstRow, lastRow } = block.run;

    setResize({
      block,
      edge,
      extent,
      hasMoved: false,
      pointerId: event.pointerId,
      row: edge === BlockEdge.Start ? firstRow : lastRow,
      x: event.clientX,
      y: event.clientY,
    });
  };

  return {
    cancel: () => setResize(null),
    preview: resize === null ? null : resized(blocks, resize, spanOf),
    // The block being resized, as it was before.
    resizing: resize?.block ?? null,
    start,
  };
};
