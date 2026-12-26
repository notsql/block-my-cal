import type { FormItemView } from "@bmc/models/form-item";
import { useEffect, useRef } from "react";

interface Wanted {
  // The list about to change, which takes away the row that has focus or draws it afresh.
  changedFrom?: FormItemView[];
  elementId: string;
}

// Puts focus where it belongs after a change to the form, as soon as that is on the page.
export const useFocusReturn = (items: FormItemView[]) => {
  const wanted = useRef<Wanted | null>(null);
  const shown = useRef(items);

  useEffect(() => {
    shown.current = items;

    if (wanted.current === null || wanted.current.changedFrom === items) {
      return;
    }

    const { elementId, changedFrom } = wanted.current;
    const element = document.querySelector<HTMLElement>(`#${elementId}`);

    if (element === null) {
      return;
    }

    wanted.current = null;

    // A changed list only gives back focus that was lost with the old row.
    if (changedFrom === undefined || document.activeElement === document.body) {
      element.focus();
    }
  });

  return {
    forget: () => {
      wanted.current = null;
    },
    focusOn: (elementId: string) => {
      wanted.current = { elementId };
    },
    keepThroughChange: (elementId: string) => {
      wanted.current = { elementId, changedFrom: shown.current };
    },
  };
};
