import { useSyncExternalStore } from "react";

const WIDE = "(min-width: 640px)";
const WEEK = 7;
const PHONE_DAYS = 3;

const wideQuery = (): MediaQueryList | undefined =>
  typeof window.matchMedia === "function" ? window.matchMedia(WIDE) : undefined;

const subscribe = (onChange: () => void) => {
  const query = wideQuery();
  query?.addEventListener("change", onChange);

  return () => {
    query?.removeEventListener("change", onChange);
  };
};

// A week fits from sm up; a phone shows three days so each cell stays tappable.
export const useDaysPerPage = (): number =>
  useSyncExternalStore(
    subscribe,
    () => ((wideQuery()?.matches ?? true) ? WEEK : PHONE_DAYS),
    () => WEEK
  );
