import type { TouchEvent } from "react";
import { useEffect, useLayoutEffect, useRef } from "react";

// How long scrolling must pause to count as rest, for browsers without `scrollend`.
const REST_MS = 150;

const hasScrollEnd = (): boolean => "onscrollend" in window;

// A scroller with this week on one page and its neighbours on the pages either side. It
// starts on this week, and asks for a neighbour once it comes to rest there.
export const useWeekSlide = ({
  firstDay,
  hasPrevious,
  onNext,
  onPrevious,
}: {
  // Tells one week from another.
  firstDay: string | undefined;
  // Whether there is a page before this week's.
  hasPrevious: boolean;
  onNext?: () => void;
  onPrevious?: () => void;
}) => {
  const row = useRef<HTMLDivElement>(null);
  const placedWidth = useRef(0);
  const touching = useRef(false);
  const restTimer = useRef<number | undefined>(undefined);
  const thisPage = hasPrevious ? 1 : 0;
  const restedOn = useRef(thisPage);

  const place = () => {
    if (row.current === null) {
      return;
    }

    restedOn.current = thisPage;
    placedWidth.current = row.current.clientWidth;
    row.current.scrollLeft = thisPage * row.current.clientWidth;
  };

  const settle = () => {
    if (row.current === null || touching.current) {
      return;
    }

    const { clientWidth, scrollLeft } = row.current;

    if (clientWidth === 0) {
      return;
    }

    // Turning the phone moves the pages, which is no slide.
    if (clientWidth !== placedWidth.current) {
      place();
      return;
    }

    const page = Math.round(scrollLeft / clientWidth);

    // Each arrival asks once, however often its rest is reported.
    if (page === restedOn.current) {
      return;
    }

    restedOn.current = page;

    if (page > thisPage) {
      onNext?.();
    }

    if (page < thisPage) {
      onPrevious?.();
    }
  };

  const latest = useRef({ place, settle });

  // Before the first paint, so the week before never flashes up.
  useLayoutEffect(() => {
    latest.current = { place, settle };
  });
  // Another week starts afresh: nothing left of the last slide may move it on again, nor a
  // finger whose lift went unheard, as its element was taken out, hold it still.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another week, or a page added or taken away before this one, moves it.
  useLayoutEffect(() => {
    window.clearTimeout(restTimer.current);
    touching.current = false;
    latest.current.place();
  }, [firstDay, thisPage]);

  useEffect(() => {
    const scroller = row.current;
    const onScrollEnd = () => {
      latest.current.settle();
    };
    // A phone's address bar resizes the window too, but only its height.
    const onResize = () => {
      if (scroller?.clientWidth !== placedWidth.current) {
        latest.current.place();
      }
    };
    scroller?.addEventListener("scrollend", onScrollEnd);
    window.addEventListener("resize", onResize);

    return () => {
      scroller?.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("resize", onResize);
      window.clearTimeout(restTimer.current);
    };
  }, []);

  const settleAfterPause = () => {
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => {
      latest.current.settle();
    }, REST_MS);
  };

  const onScroll = () => {
    window.clearTimeout(restTimer.current);

    if (!hasScrollEnd()) {
      settleAfterPause();
    }
  };
  // A finger lifted from a row already at rest scrolls no further, so no `scrollend` follows.
  const onTouch = (event: TouchEvent) => {
    touching.current = event.touches.length > 0;

    if (event.touches.length === 0) {
      settleAfterPause();
    }
  };

  return {
    handlers: {
      onScroll,
      onTouchCancel: onTouch,
      onTouchEnd: onTouch,
      onTouchStart: onTouch,
    },
    row,
  };
};
