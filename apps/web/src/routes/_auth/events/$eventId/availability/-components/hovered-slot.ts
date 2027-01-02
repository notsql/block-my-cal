import { createContext } from "react";

// Where the mouse is on everyone's calendar. It is a place rather than who is free there, so it
// stays right when the days or the people compared change under a still mouse.
export interface HoveredSlot {
  col: number;
  row: number;
}

export const HoveredSlotContext = createContext<HoveredSlot | null>(null);

// Apart from the slot itself, so the calendar can set it without being redrawn by it.
export const SetHoveredSlotContext = createContext<
  (slot: HoveredSlot | null) => void
>(() => undefined);
