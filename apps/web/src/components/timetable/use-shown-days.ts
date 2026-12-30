import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { DAYS_ON_SCREEN } from "./grid-columns";

// Snapping can rest a fraction of a pixel short of the end.
const EDGE_PX = 2;
// With no scrolling for this long, a swipe's momentum has run out.
const QUIET_MS = 150;

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Which days a sideways-scrolling grid has on screen, with its pinned headings kept in step.
export const useShownDays = (days: string[], opensAt: number) => {
  const grid = useRef<HTMLDivElement>(null);
  const headings = useRef<HTMLDivElement>(null);
  const openedLeft = useRef(0);
  const holdTimer = useRef<number | undefined>(undefined);
  const [firstDay] = days;
  const lastStart = Math.max(days.length - DAYS_ON_SCREEN, 0);
  const opening = Math.min(opensAt, lastStart);
  const [firstShown, setFirstShown] = useState(opening);
  const [openedDay, setOpenedDay] = useState(firstDay);

  // Other days start afresh, wherever the last ones were scrolled to.
  if (openedDay !== firstDay) {
    setOpenedDay(firstDay);
    setFirstShown(opening);
  }

  const release = () => {
    window.clearTimeout(holdTimer.current);
    holdTimer.current = undefined;
  };

  // Keeps the days where they open until scrolling goes quiet: a swipe's momentum outlasts
  // the days it began on, and would carry the new ones away.
  const hold = () => {
    release();
    holdTimer.current = window.setTimeout(release, QUIET_MS);
  };

  useEffect(() => () => window.clearTimeout(holdTimer.current), []);

  // How far the grid scrolls to move on by one day.
  const dayStep = (scroller: HTMLDivElement): number =>
    lastStart === 0
      ? 0
      : (scroller.scrollWidth - scroller.clientWidth) / lastStart;

  // Before the first paint, so new days never flash up scrolled to the wrong place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only the opening places the days, not a later change in how many there are.
  useLayoutEffect(() => {
    if (grid.current === null || headings.current === null) {
      return;
    }

    const opensAtEnd = opensAt > 0 && opensAt >= lastStart;

    grid.current.scrollLeft = opensAtEnd
      ? grid.current.scrollWidth
      : opensAt * dayStep(grid.current);
    // Read back, as browsers round it.
    openedLeft.current = grid.current.scrollLeft;
    headings.current.scrollLeft = openedLeft.current;
  }, [firstDay, opensAt]);

  const onScroll = () => {
    if (grid.current === null) {
      return;
    }

    if (holdTimer.current !== undefined) {
      hold();

      // Putting it back scrolls too, so a rounding difference must not count as moved.
      if (Math.abs(grid.current.scrollLeft - openedLeft.current) > EDGE_PX) {
        grid.current.scrollLeft = openedLeft.current;
      }
    }

    const { scrollLeft } = grid.current;
    const step = dayStep(grid.current);

    if (headings.current !== null) {
      headings.current.scrollLeft = scrollLeft;
    }

    if (step > 0) {
      const nearest = Math.round(scrollLeft / step);
      setFirstShown(Math.min(Math.max(nearest, 0), lastStart));
    }
  };

  // The last day can't reach the left column, so it stops on the right.
  const showDay = (index: number) => {
    if (grid.current === null) {
      return;
    }

    release();
    grid.current.scrollTo({
      behavior: prefersReducedMotion() ? "instant" : "smooth",
      left: Math.min(index, lastStart) * dayStep(grid.current),
    });
  };

  // Which ways a swipe has nothing left to scroll. Days that all fit are at both ends.
  const edges = (): { left: boolean; right: boolean } => {
    if (grid.current === null) {
      return { left: false, right: false };
    }

    const { clientWidth, scrollLeft, scrollWidth } = grid.current;

    return {
      left: scrollLeft >= scrollWidth - clientWidth - EDGE_PX,
      right: scrollLeft <= EDGE_PX,
    };
  };

  return {
    edges,
    firstShown,
    grid,
    headings,
    hold,
    onScroll,
    release,
    showDay,
  };
};
