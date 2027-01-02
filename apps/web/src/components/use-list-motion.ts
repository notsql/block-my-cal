import { useLayoutEffect, useRef } from "react";

import { prefersReducedMotion } from "@/lib/prefers-reduced-motion";

const TIMING = { duration: 280, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };

interface Placed {
  order: string;
  places: Map<Element, number>;
}

const placesIn = (list: HTMLElement): Map<Element, number> =>
  new Map(
    Array.from(list.children, (row) => [
      row,
      row instanceof HTMLElement ? row.offsetTop : 0,
    ])
  );

// As a list's rows change, new ones fade in and the rest glide to their new places. A list
// that has only just appeared stays still. Put the ref on the element around the rows.
export const useListMotion = <List extends HTMLElement>(
  rows: { id: string }[] | undefined
) => {
  const list = useRef<List>(null);
  const last = useRef<Placed | null>(null);
  const order = rows?.map(({ id }) => id).join() ?? "";

  // At every render, as a row can grow or shrink without the list changing.
  useLayoutEffect(() => {
    const before = last.current;

    if (list.current === null) {
      last.current = null;
      return;
    }

    const places = placesIn(list.current);
    last.current = { order, places };

    if (before === null || before.order === order || prefersReducedMotion()) {
      return;
    }

    for (const [row, top] of places) {
      const from = before.places.get(row);

      if (from === undefined) {
        row.animate?.([{ opacity: 0 }, { opacity: 1 }], TIMING);
      } else if (from !== top) {
        row.animate?.(
          [{ transform: `translateY(${from - top}px)` }, { transform: "none" }],
          TIMING
        );
      }
    }
  });

  return list;
};
