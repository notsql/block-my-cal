import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import type { PointerEvent, TouchEvent } from "react";

import { BlockEdge } from "./use-resize-block";

const LABEL = {
  [BlockEdge.End]: "Change end time",
  [BlockEdge.Start]: "Change start time",
};

// 44px around the grip. The start's is on the right, clear of the block's times, and the end's
// on the left, so the two never overlap on a short block. Against the grid's own edge there is
// less room outside the block, so more of it goes inside.
const TARGET = {
  [BlockEdge.End]: "left-0 -bottom-5.5",
  [BlockEdge.Start]: "right-0 -top-5.5",
};
const TARGET_AT_LIMIT = {
  [BlockEdge.End]: "left-0 -bottom-4",
  [BlockEdge.Start]: "right-0 -top-2",
};
const GRIP = {
  [BlockEdge.End]: "left-3.75 -bottom-1.75",
  [BlockEdge.Start]: "right-3.75 -top-1.75",
};

// A swipe over the grid changes days; one that starts here does not.
const keepFromSwipe = (event: TouchEvent) => {
  event.stopPropagation();
};

// Drags one edge of the selected block. While it does, the grip moves on to the edge's new cell,
// but the button stays in the old one: a browser may stop following a finger whose element goes.
export const BlockHandle = ({
  atLimit,
  edge,
  hasButton,
  hasGrip,
  isResizing,
  onStart,
}: {
  // On the first or last row, at this edge.
  atLimit: boolean;
  edge: BlockEdge;
  hasButton: boolean;
  hasGrip: boolean;
  isResizing: boolean;
  onStart: (edge: BlockEdge, event: PointerEvent) => void;
}) => {
  const handlePointerDown = (event: PointerEvent) => {
    if (event.button === 0) {
      onStart(edge, event);
    }
  };

  return (
    <span className="pointer-events-none relative z-15 block">
      {hasGrip ? (
        <span
          aria-hidden="true"
          className={cn(
            "border-primary bg-background absolute size-3.5 rounded-full border-2",
            GRIP[edge]
          )}
        />
      ) : null}
      {hasButton ? (
        <Button
          aria-label={LABEL[edge]}
          className={cn(
            "absolute size-11 touch-none",
            // Out of the way of the search for the cell under the finger.
            isResizing ? "pointer-events-none" : "pointer-events-auto",
            (atLimit ? TARGET_AT_LIMIT : TARGET)[edge]
          )}
          onPointerDown={handlePointerDown}
          onTouchStart={keepFromSwipe}
          tabIndex={-1}
          type="button"
          variant="link"
        />
      ) : null}
    </span>
  );
};
