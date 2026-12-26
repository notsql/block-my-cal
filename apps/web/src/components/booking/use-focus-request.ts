import { useEffect, useState } from "react";

// The first control marked as having a problem, in page order.
export const FIRST_PROBLEM = [
  "input",
  "textarea",
  "[role=radio]",
  "[role=checkbox]",
]
  .map((control) => `${control}[aria-invalid="true"]`)
  .join(", ");

// Moves focus to what a selector finds once the change being made is on the page.
export const useFocusRequest = (): ((selector: string) => void) => {
  const [selector, setSelector] = useState<string | null>(null);

  useEffect(() => {
    if (selector === null) {
      return;
    }

    document.querySelector<HTMLElement>(selector)?.focus();
    setSelector(null);
  }, [selector]);

  return setSelector;
};
