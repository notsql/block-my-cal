import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

import { useWideTimetable } from "./use-wide-timetable";

const OFFSET_PX = 40;
const TIMING = { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
const TIMES = "tbody th, thead tr:first-child th:first-child";

const slideFrom = (offset: number) => [
  { transform: `translateX(${offset}px)` },
  { transform: "none" },
];

// On a wide screen, another week's days slide in from the side they lie on, while the times
// beside them stay still. A phone scrolls there instead.
export const useWeekGlide = (
  grid: RefObject<HTMLElement | null>,
  firstDay: string | undefined
) => {
  const wide = useWideTimetable();
  const lastFirstDay = useRef(firstDay);

  useLayoutEffect(() => {
    const from = lastFirstDay.current;
    lastFirstDay.current = firstDay;
    const table = grid.current?.querySelector("table");

    if (from === undefined || firstDay === undefined || from === firstDay) {
      return;
    }

    if (!(wide && table?.animate) || prefersReducedMotion()) {
      return;
    }

    const offset = firstDay > from ? OFFSET_PX : -OFFSET_PX;
    const animations = [table.animate(slideFrom(offset), TIMING)];

    for (const time of table.querySelectorAll(TIMES)) {
      animations.push(time.animate(slideFrom(-offset), TIMING));
    }

    return () => {
      for (const animation of animations) {
        animation.cancel();
      }
    };
  }, [firstDay, grid, wide]);
};
