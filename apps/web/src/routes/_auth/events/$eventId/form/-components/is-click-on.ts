import type { MouseEvent } from "react";

import { isOver } from "./is-over";

// Whether a click was over an element, even one that lies under what was clicked. One from the
// keyboard has no position, so it never is.
export const isClickOn = (
  event: MouseEvent,
  element: HTMLElement | null
): boolean => {
  if (element === null || event.detail === 0) {
    return false;
  }

  return isOver(event, element);
};
