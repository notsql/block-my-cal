import { useEffect, useRef } from "react";

// Moves focus to an element as it appears, where what had focus has just gone.
export const useFocusOnMount = <Focusable extends HTMLElement>(
  takesFocus: boolean
) => {
  const ref = useRef<Focusable>(null);
  const takesFocusRef = useRef(takesFocus);

  useEffect(() => {
    if (takesFocusRef.current) {
      ref.current?.focus();
    }
  }, []);

  return ref;
};
