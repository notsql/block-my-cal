import { useSyncExternalStore } from "react";

const FINE = "(pointer: fine)";

const fineQuery = (): MediaQueryList | undefined =>
  typeof window.matchMedia === "function" ? window.matchMedia(FINE) : undefined;

const subscribe = (onChange: () => void) => {
  const query = fineQuery();
  query?.addEventListener("change", onChange);

  return () => {
    query?.removeEventListener("change", onChange);
  };
};

// Whether there is a mouse or the like. Browsers do not drag and drop by touch.
export const useFinePointer = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => fineQuery()?.matches ?? false,
    () => false
  );
