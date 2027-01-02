import type { RefObject } from "react";
import { useEffect, useState } from "react";

import type { Range } from "@/components/timetable/ranges";
import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

import { SAMPLE_PICKED } from "./booking-preview-data";

const CELL_MS = 15 * 60 * 1000;
// How much can be in view before its first picked time is.
const UNNOTICED = 0.2;
const HALF = 0.5;
const STEP_MS = 220;
const PAUSE_MS = 400;

// The picked times as they are marked: a cell more each time, one block after another.
const FRAMES: Range[][] = SAMPLE_PICKED.flatMap((block, index) => {
  const done = SAMPLE_PICKED.slice(0, index);
  const cells = (block.endsAt.getTime() - block.startsAt.getTime()) / CELL_MS;

  return Array.from({ length: cells }, (_, cell) => [
    ...done,
    {
      startsAt: block.startsAt,
      endsAt: new Date(block.startsAt.getTime() + (cell + 1) * CELL_MS),
    },
  ]);
});

// The sample's picked times, marked one by one the first time they scroll into view. They are
// simply there without scripts, or when already in view as the page loads.
export const useSamplePainting = (
  grid: RefObject<HTMLElement | null>
): Range[] => {
  const [picked, setPicked] = useState(SAMPLE_PICKED);

  useEffect(() => {
    if (
      grid.current === null ||
      typeof IntersectionObserver === "undefined" ||
      prefersReducedMotion()
    ) {
      return;
    }

    let isWaiting = false;
    let timers: number[] = [];
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry === undefined) {
          return;
        }

        if (!isWaiting && entry.intersectionRatio < UNNOTICED) {
          isWaiting = true;
          setPicked([]);
          return;
        }

        // Its times were in view from the start, so it stays as it is.
        if (!isWaiting) {
          observer.disconnect();
          return;
        }

        if (entry.intersectionRatio < HALF) {
          return;
        }

        observer.disconnect();
        timers = FRAMES.map((frame, index) =>
          window.setTimeout(() => setPicked(frame), PAUSE_MS + index * STEP_MS)
        );
      },
      { threshold: [UNNOTICED, HALF] }
    );
    observer.observe(grid.current);

    return () => {
      observer.disconnect();

      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [grid]);

  return picked;
};
