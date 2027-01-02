import type { ReactNode } from "react";
import { useState, useSyncExternalStore } from "react";

import type { HoveredSlot } from "./hovered-slot";
import { HoveredSlotContext, SetHoveredSlotContext } from "./hovered-slot";
import type { TappedSlot, TappedSlotStore } from "./tapped-slot";

const placeOf = (
  slot: TappedSlot | null,
  strip: string[],
  rows: number[]
): HoveredSlot | null => {
  if (slot === null) {
    return null;
  }

  const col = strip.indexOf(slot.day);
  const row = rows.indexOf(slot.start);

  return col === -1 || row === -1 ? null : { col, row };
};

// Shares the slot under the mouse, or else the one tapped, with the legend. `children` is made
// outside, so moving the mouse redraws only what reads the slot, never the calendar's many cells.
export const HoveredSlotProvider = ({
  children,
  rows,
  strip,
  tappedSlot,
}: {
  children: ReactNode;
  // The calendar's rows and columns.
  rows: number[];
  strip: string[];
  tappedSlot: TappedSlotStore;
}) => {
  const [hovered, setHovered] = useState<HoveredSlot | null>(null);
  const tapped = useSyncExternalStore(tappedSlot.subscribe, tappedSlot.get);

  return (
    <SetHoveredSlotContext value={setHovered}>
      <HoveredSlotContext value={hovered ?? placeOf(tapped, strip, rows)}>
        {children}
      </HoveredSlotContext>
    </SetHoveredSlotContext>
  );
};
