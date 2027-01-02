import type { ReactNode } from "react";
import { useState } from "react";

import type { HoveredSlot } from "./hovered-slot";
import { HoveredSlotContext, SetHoveredSlotContext } from "./hovered-slot";

// Shares the slot under the mouse with the legend. `children` is made outside, so moving the
// mouse redraws only what reads the slot, never the calendar's many cells.
export const HoveredSlotProvider = ({ children }: { children: ReactNode }) => {
  const [slot, setSlot] = useState<HoveredSlot | null>(null);

  return (
    <SetHoveredSlotContext value={setSlot}>
      <HoveredSlotContext value={slot}>{children}</HoveredSlotContext>
    </SetHoveredSlotContext>
  );
};
