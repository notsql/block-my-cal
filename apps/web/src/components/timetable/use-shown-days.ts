import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

import { DAYS_ON_SCREEN } from "./grid-columns";
import type { DayStrip } from "./use-day-strip";
import { useScrollRest } from "./use-scroll-rest";

// Which days a sideways-scrolling grid has on screen, with its pinned headings kept in step.
// It asks for a neighbouring week once it comes to rest with none of this week's days showing.
export const useShownDays = ({
  before,
  days,
  onNextDays,
  onPreviousDays,
  opensAt,
  strip,
}: DayStrip & {
  days: string[];
  onNextDays?: () => void;
  onPreviousDays?: () => void;
  // Which of `days` it first appears at.
  opensAt: number;
}) => {
  const grid = useRef<HTMLDivElement>(null);
  const headings = useRef<HTMLDivElement>(null);
  const placedWidth = useRef(0);
  // A scroll of the grid's own, until it lands or is taken over.
  const gliding = useRef<{ from: number; to: number } | null>(null);
  // The first day of the week last asked for, so that one rest asks once.
  const askedFor = useRef<string | undefined>(undefined);
  const [firstDay] = days;
  const placedWeek = useRef(firstDay);
  const after = before + days.length;
  // The last day can't reach the left column, so it stops on the right.
  const lastStart = Math.max(strip.length - DAYS_ON_SCREEN, 0);
  const weekStart = Math.min(before, lastStart);
  const [leftDay, setLeftDay] = useState(
    strip[Math.min(before + opensAt, lastStart)]
  );
  const leftCol = strip.indexOf(leftDay ?? "");

  // The day on screen is gone, so the week opens at its first.
  if (leftCol === -1 && strip.length > 0) {
    setLeftDay(strip[weekStart]);
  }

  // How far the grid scrolls to move on by one day.
  const dayStep = ({ clientWidth, scrollWidth }: HTMLDivElement): number =>
    lastStart === 0 ? 0 : (scrollWidth - clientWidth) / lastStart;

  const colAt = (scroller: HTMLDivElement, step: number): number =>
    Math.min(Math.max(Math.round(scroller.scrollLeft / step), 0), lastStart);

  const isWeekOnScreen = (col: number): boolean =>
    col < after && col + DAYS_ON_SCREEN > before;

  const place = () => {
    if (grid.current === null) {
      return;
    }

    gliding.current = null;
    placedWidth.current = grid.current.clientWidth;
    grid.current.scrollLeft =
      Math.min(Math.max(leftCol, 0), lastStart) * dayStep(grid.current);

    if (headings.current !== null) {
      // Read back, as browsers round it.
      headings.current.scrollLeft = grid.current.scrollLeft;
    }
  };

  const glide = (col: number) => {
    if (grid.current === null) {
      return;
    }

    const step = dayStep(grid.current);

    if (step === 0) {
      return;
    }

    const left = Math.min(col, lastStart) * step;
    gliding.current = { from: grid.current.scrollLeft, to: left };
    grid.current.scrollTo({
      behavior: prefersReducedMotion() ? "instant" : "smooth",
      left,
    });
  };

  // Short of where the grid is gliding to. Anywhere off that path, something else scrolled it.
  const isOnTheWay = (left: number, step: number): boolean => {
    if (gliding.current === null) {
      return false;
    }

    const { from, to } = gliding.current;

    return (
      left >= Math.min(from, to) &&
      left <= Math.max(from, to) &&
      Math.abs(left - to) > step / 2
    );
  };

  const settle = () => {
    if (grid.current === null || grid.current.clientWidth === 0) {
      return;
    }

    const step = dayStep(grid.current);

    if (step === 0) {
      return;
    }

    // Placing the grid reports a rest of its own, which can come once it is gliding away.
    if (isOnTheWay(grid.current.scrollLeft, step)) {
      return;
    }

    gliding.current = null;
    const col = colAt(grid.current, step);

    if (isWeekOnScreen(col)) {
      askedFor.current = undefined;
      return;
    }

    const isLater = col >= after;
    const wanted = isLater ? strip[after] : strip[0];

    if (askedFor.current === wanted) {
      return;
    }

    askedFor.current = wanted;

    if (isLater) {
      onNextDays?.();
      return;
    }

    onPreviousDays?.();
  };

  const { forget, handlers } = useScrollRest(grid, settle);

  // Keeps the days on screen where they are as the columns change under them, then glides to
  // the week's first unless scrolling is what brought it here.
  const moveToWeek = () => {
    place();

    if (placedWeek.current === firstDay) {
      return;
    }

    const wasScrolledTo =
      askedFor.current === firstDay && isWeekOnScreen(leftCol);
    placedWeek.current = firstDay;
    askedFor.current = undefined;
    forget();

    if (!wasScrolledTo && leftCol !== weekStart) {
      glide(before);
    }
  };

  const latest = useRef({ moveToWeek, place });

  // Before paint, so the days never flash up scrolled to the wrong place.
  useLayoutEffect(() => {
    latest.current = { moveToWeek, place };
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: another week, or days added or taken away around this one, moves the columns.
  useLayoutEffect(() => {
    latest.current.moveToWeek();
  }, [before, firstDay, strip.length]);

  useEffect(() => {
    // Turning the phone changes how wide a day is, which is no scroll.
    const onResize = () => {
      if (grid.current?.clientWidth !== placedWidth.current) {
        latest.current.place();
      }
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const onScroll = () => {
    handlers.onScroll();

    if (grid.current === null) {
      return;
    }

    if (headings.current !== null) {
      headings.current.scrollLeft = grid.current.scrollLeft;
    }

    const step = dayStep(grid.current);

    if (step > 0) {
      setLeftDay(strip[colAt(grid.current, step)]);
    }
  };
  const takeOver = () => {
    gliding.current = null;
  };

  return {
    // Of this week's days; below 0 or past the last when a neighbour's is at the left.
    firstShown: leftCol - before,
    grid,
    handlers: {
      ...handlers,
      onKeyDown: takeOver,
      onScroll,
      onTouchStart: (event: Parameters<typeof handlers.onTouchStart>[0]) => {
        takeOver();
        handlers.onTouchStart(event);
      },
      onWheel: takeOver,
    },
    headings,
    showDay: (index: number) => {
      glide(before + index);
    },
  };
};
