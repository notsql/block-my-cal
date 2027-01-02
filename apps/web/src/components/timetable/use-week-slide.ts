import { useEffect, useLayoutEffect, useRef } from "react";

import { useScrollRest } from "./use-scroll-rest";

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
    if (row.current === null) {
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

  const { forget, handlers } = useScrollRest(row, settle);
  const latest = useRef({ forget, place });

  // Before the first paint, so the week before never flashes up.
  useLayoutEffect(() => {
    latest.current = { forget, place };
  });
  // Another week starts afresh: nothing left of the last slide may move it on again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another week, or a page added or taken away before this one, moves it.
  useLayoutEffect(() => {
    latest.current.forget();
    latest.current.place();
  }, [firstDay, thisPage]);

  useEffect(() => {
    // A phone's address bar resizes the window too, but only its height.
    const onResize = () => {
      if (row.current?.clientWidth !== placedWidth.current) {
        latest.current.place();
      }
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return { handlers, row };
};
