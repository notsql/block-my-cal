import type { RefObject, TouchEvent } from "react";
import { useEffect, useLayoutEffect, useRef } from "react";

// How long scrolling must pause to count as rest, for browsers without `scrollend`.
const REST_MS = 150;

const hasScrollEnd = (): boolean => "onscrollend" in window;

// Says when a scroller has come to rest with no finger on it. One rest may be reported twice.
export const useScrollRest = (
  scroller: RefObject<HTMLElement | null>,
  onRest: () => void
) => {
  const touching = useRef<boolean>(false);
  const restTimer = useRef<number | undefined>(undefined);

  const settle = () => {
    if (touching.current) {
      return;
    }

    onRest();
  };

  const latest = useRef(settle);

  useLayoutEffect(() => {
    latest.current = settle;
  });

  useEffect(() => {
    const element = scroller.current;
    const onScrollEnd = () => {
      latest.current();
    };
    element?.addEventListener("scrollend", onScrollEnd);

    return () => {
      element?.removeEventListener("scrollend", onScrollEnd);
      window.clearTimeout(restTimer.current);
    };
  }, [scroller]);

  const settleAfterPause = () => {
    window.clearTimeout(restTimer.current);
    restTimer.current = window.setTimeout(() => {
      latest.current();
    }, REST_MS);
  };

  const onScroll = () => {
    window.clearTimeout(restTimer.current);

    if (!hasScrollEnd()) {
      settleAfterPause();
    }
  };
  // A finger lifted from a scroller already at rest scrolls no further, so no `scrollend` follows.
  const onTouch = (event: TouchEvent) => {
    touching.current = event.touches.length > 0;

    if (event.touches.length === 0) {
      settleAfterPause();
    }
  };

  return {
    // Drops a rest still to be reported, and a finger whose lift went unheard, as its element
    // was taken out.
    forget: () => {
      window.clearTimeout(restTimer.current);
      touching.current = false;
    },
    handlers: {
      onScroll,
      onTouchCancel: onTouch,
      onTouchEnd: onTouch,
      onTouchStart: onTouch,
    },
  };
};
