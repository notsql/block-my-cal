import { useSyncExternalStore } from "react";

const WIDE = "(min-width: 640px)";

const wideQuery = (): MediaQueryList | undefined =>
  typeof window.matchMedia === "function" ? window.matchMedia(WIDE) : undefined;

const subscribe = (onChange: () => void) => {
  const query = wideQuery();
  query?.addEventListener("change", onChange);

  return () => {
    query?.removeEventListener("change", onChange);
  };
};

// From sm up a timetable has room for a week and its controls; narrower is a phone.
export const useWideTimetable = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => wideQuery()?.matches ?? true,
    () => true
  );
