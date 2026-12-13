import { useSyncExternalStore } from "react";

const WIDE = "(min-width: 768px)";

const wideQuery = (): MediaQueryList | undefined =>
  typeof window.matchMedia === "function" ? window.matchMedia(WIDE) : undefined;

const subscribe = (onChange: () => void) => {
  const query = wideQuery();
  query?.addEventListener("change", onChange);

  return () => {
    query?.removeEventListener("change", onChange);
  };
};

// From md up settings keep a side nav beside each page; narrower, they open on a list of
// the pages, and each page leads back to it.
export const useWideSettings = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => wideQuery()?.matches ?? true,
    () => true
  );
