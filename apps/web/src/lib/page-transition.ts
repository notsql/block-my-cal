import type { AnyRoute, RouterOptions } from "@tanstack/react-router";

import { settingsDrill } from "./settings-drill";
import { tabSlide } from "./tab-slide";

type PageTransition = Exclude<
  RouterOptions<AnyRoute, "never">["defaultViewTransition"],
  boolean | undefined
>;

// Safari animates a swipe back by itself, and a second animation would play on top of it.
let hasMovedAlready = false;

export const watchHistorySwipes = () => {
  if (typeof window === "undefined") {
    return;
  }

  window.addEventListener("popstate", (event) => {
    hasMovedAlready = event.hasUAVisualTransition;
  });
};

// Only for another page, not a change within one. The styles are in index.css.
export const pageTransition: PageTransition = {
  types: ({ fromLocation, pathChanged, toLocation }) => {
    const isSwipe = hasMovedAlready;
    hasMovedAlready = false;

    if (isSwipe || fromLocation === undefined || !pathChanged) {
      return false;
    }

    const from = fromLocation.pathname;
    const to = toLocation.pathname;

    return [...settingsDrill(from, to), ...tabSlide(from, to)];
  },
};
