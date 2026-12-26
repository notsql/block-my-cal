import { useEffect, useEffectEvent, useRef } from "react";

// How long a release waits for its click. Some never get one: iOS sends none for blank parts of
// the page, nor do browsers for disabled buttons.
const CLICK_WAIT_MS = 400;

// What keeps focus once clicked. Safari does not focus buttons, so focus itself cannot tell.
const CONTROLS =
  "a, button, input, label, select, textarea, [role=alertdialog], [role=dialog], [role=menu]";

const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest(CONTROLS) !== null;

// Notices a click outside an element, or Tab taking focus out of it. The click has run its
// course by then, so what it was for still happens. `insideProps` go on the element: React
// passes them events from its popups too, wherever those are on the page.
export const useAway = (onAway: (toControl: boolean) => void) => {
  const isInside = useRef<boolean>(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const goAway = useEffectEvent(onAway);

  useEffect(() => {
    const forget = () => {
      clearTimeout(timer.current);
    };
    const goAwayIn = (wait: number, toControl: boolean) => {
      forget();
      timer.current = setTimeout(() => goAway(toControl), wait);
    };

    // These run before React's own, which then say if it was inside after all.
    const handleFocus = () => {
      isInside.current = false;
    };
    const handlePress = () => {
      forget();
      isInside.current = false;
    };

    const handleRelease = (event: PointerEvent) => {
      if (event.button === 0 && !isInside.current) {
        goAwayIn(CLICK_WAIT_MS, isControl(event.target));
      }
    };
    const handleClick = (event: MouseEvent) => {
      if (!isInside.current) {
        goAwayIn(0, isControl(event.target));
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !isInside.current) {
        return;
      }

      // Focus moves after this. It stays inside when it goes to the browser's own controls.
      forget();
      timer.current = setTimeout(() => {
        if (!isInside.current) {
          goAway(true);
        }
      });
    };

    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    window.addEventListener("focusin", handleFocus, options);
    window.addEventListener("pointerdown", handlePress, options);
    window.addEventListener("pointerup", handleRelease, options);
    window.addEventListener("click", handleClick, options);
    window.addEventListener("keydown", handleKeyDown, options);

    return () => {
      forget();
      listening.abort();
    };
  }, []);

  const markInside = () => {
    isInside.current = true;
  };

  return {
    // For when the click has been dealt with otherwise.
    forgetClick: () => {
      clearTimeout(timer.current);
    },
    insideProps: {
      onFocusCapture: markInside,
      onPointerDownCapture: markInside,
    },
  };
};
