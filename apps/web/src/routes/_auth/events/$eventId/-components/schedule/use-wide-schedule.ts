import { useSyncExternalStore } from "react";

const WIDE = "(min-width: 1024px)";

const wideQuery = (): MediaQueryList | undefined =>
  typeof window.matchMedia === "function" ? window.matchMedia(WIDE) : undefined;

const subscribe = (onChange: () => void) => {
  const query = wideQuery();
  query?.addEventListener("change", onChange);

  return () => {
    query?.removeEventListener("change", onChange);
  };
};

// From lg up the schedule is a table under a toolbar of controls; narrower, it is a list
// with its controls folded into menus.
export const useWideSchedule = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => wideQuery()?.matches ?? true,
    () => true
  );
