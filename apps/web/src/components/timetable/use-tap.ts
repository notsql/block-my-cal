import type { PointerEvent } from "react";
import { useRef } from "react";

import { SETTLED_PX } from "./sideways";

interface Touch {
  firstDay: string | undefined;
  hasMoved: boolean;
  x: number;
  y: number;
}

// Tells a finger's tap from the end of a scroll, which some browsers also send a click for.
// The cells outlast the days in them, so a touch that began on other days is no tap either.
export const useTap = (firstDay: string | undefined) => {
  const touch = useRef<Touch | null>(null);

  const start = ({ clientX, clientY, pointerType }: PointerEvent) => {
    touch.current =
      pointerType === "touch"
        ? { firstDay, hasMoved: false, x: clientX, y: clientY }
        : null;
  };

  const follow = ({ clientX, clientY }: PointerEvent) => {
    const from = touch.current;

    if (
      from !== null &&
      Math.hypot(clientX - from.x, clientY - from.y) > SETTLED_PX
    ) {
      from.hasMoved = true;
    }
  };

  return {
    follow,
    isTap: () =>
      touch.current?.hasMoved === false && touch.current.firstDay === firstDay,
    isTouch: () => touch.current !== null,
    start,
  };
};
