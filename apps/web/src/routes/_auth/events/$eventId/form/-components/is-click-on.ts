import type { MouseEvent } from "react";

// Whether a click was over an element, even one that lies under what was clicked. One from the
// keyboard has no position, so it never is.
export const isClickOn = (
  { clientX, clientY, detail }: MouseEvent,
  element: HTMLElement | null
): boolean => {
  if (element === null || detail === 0) {
    return false;
  }

  const { bottom, left, right, top } = element.getBoundingClientRect();

  return (
    clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
  );
};
