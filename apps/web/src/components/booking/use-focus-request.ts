import { useEffect, useState } from "react";

// The first control marked as having a problem, in page order.
export const FIRST_PROBLEM = [
  "button",
  "input",
  "textarea",
  "[role=textbox]",
  "[role=radio]",
  "[role=checkbox]",
]
  .map((control) => `${control}[aria-invalid="true"]`)
  .join(", ");

// Moves focus to what a selector finds once the change being made is on the page. One given
// from the start is for as soon as the component is.
export const useFocusRequest = (
  first: string | null = null
): ((selector: string) => void) => {
  const [selector, setSelector] = useState<string | null>(first);

  useEffect(() => {
    if (selector === null) {
      return;
    }

    document.querySelector<HTMLElement>(selector)?.focus();
    setSelector(null);
  }, [selector]);

  return setSelector;
};
