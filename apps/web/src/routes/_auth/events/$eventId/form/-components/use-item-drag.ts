import type { FormItemView } from "@bmc/models/form-item";
import type { DragEvent } from "react";
import { useState } from "react";

import type { FormBlock } from "./form-blocks";
import { blockOf } from "./form-blocks";
import { applyMove } from "./form-moves";

// Dragging a question or section with the browser's own drag and drop. `landing` is what it
// would go after, null being the start; undefined is nowhere, or where it already is.
export const useItemDrag = ({
  blocks,
  items,
  off,
  onMove,
}: {
  blocks: FormBlock[];
  items: FormItemView[];
  off: boolean;
  onMove: (itemId: string, afterId: string | null) => void;
}) => {
  const [dragged, setDragged] = useState<string | null>(null);
  const [landing, setLanding] = useState<string | null | undefined>();
  const dragsSection = blocks.some(({ section }) => section?.id === dragged);

  const end = () => {
    setDragged(null);
    setLanding(undefined);
  };

  const start = (event: DragEvent<HTMLElement>, itemId: string) => {
    if (off) {
      event.preventDefault();
      return;
    }

    const row = event.currentTarget.parentElement;
    event.dataTransfer.effectAllowed = "move";
    // Firefox starts no drag without data.
    event.dataTransfer.setData("text/plain", "");

    if (row !== null) {
      event.dataTransfer.setDragImage(row, 0, 0);
    }

    setDragged(itemId);
  };

  const overPlace = (afterId: string | null) => {
    if (dragged === null) {
      return;
    }

    const moved = applyMove(items, dragged, afterId);
    const goesNowhere = moved.every(({ id }, index) => id === items[index]?.id);

    setLanding(goesNowhere ? undefined : afterId);
  };

  // The half of the row under the pointer decides the side it lands on.
  const overRow = (event: DragEvent<HTMLElement>, itemId: string) => {
    const { height, top } = event.currentTarget.getBoundingClientRect();
    const index = items.findIndex(({ id }) => id === itemId);
    const isAbove = event.clientY < top + height / 2;

    overPlace(isAbove ? (items[index - 1]?.id ?? null) : itemId);
  };

  // Props for a row, and for what stands for the place after an item.
  const rowProps = (itemId: string) => ({
    onDragOver: (event: DragEvent<HTMLElement>) => {
      overRow(event, itemId);
    },
  });
  const placeProps = (afterId: string | null) => ({
    onDragOver: () => {
      overPlace(afterId);
    },
  });

  // The whole form takes the drop, so the gaps between rows do too.
  const formProps = {
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (dragged !== null) {
        event.preventDefault();
      }
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      const isInside =
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget);

      if (!isInside) {
        setLanding(undefined);
      }
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (dragged === null) {
        return;
      }

      event.preventDefault();

      if (landing !== undefined) {
        onMove(dragged, landing);
      }

      // The row may be drawn afresh elsewhere, and then never hears that the drag ended.
      end();
    },
  };

  // A question's line is under what it lands after.
  const landsAfter = (afterId: string | null): boolean =>
    dragged !== null && !dragsSection && landing === afterId;

  // A section's is under the whole block it lands after.
  const landsAfterBlock = (block: FormBlock): boolean => {
    if (!dragsSection || landing === undefined) {
      return false;
    }

    return landing === null
      ? block.section === null
      : blockOf(blocks, landing) === block;
  };

  return {
    dragged,
    end,
    formProps,
    landsAfter,
    landsAfterBlock,
    off,
    placeProps,
    rowProps,
    start,
  };
};
