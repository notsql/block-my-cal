import type { RefObject } from "react";
import { useLayoutEffect, useState } from "react";

import { pointKey } from "./point-key";
import type { DayStrip } from "./use-day-strip";
import type { Point } from "./use-drag-paint";

interface TabStop extends Point {
  before: number;
  day: string | undefined;
  firstDay: string | undefined;
  // It had the focus when its column moved, so the focus goes with it.
  takesFocus: boolean;
}

// The one cell that takes Tab. It stays on its day when the week changes, or goes to the same
// place in the new week, so that Tab never scrolls to another.
export const useTabStop = (
  { before, days, strip }: DayStrip & { days: string[] },
  buttons: RefObject<Map<string, HTMLButtonElement>>
) => {
  const [firstDay] = days;
  const [stop, setStop] = useState<TabStop>({
    before,
    col: before,
    day: firstDay,
    firstDay,
    row: 0,
    takesFocus: false,
  });

  if (stop.firstDay !== firstDay || stop.before !== before) {
    const sameDay = days.indexOf(stop.day ?? "");
    const samePlace = Math.min(
      Math.max(stop.col - stop.before, 0),
      Math.max(days.length - 1, 0)
    );
    const index = sameDay === -1 ? samePlace : sameDay;

    setStop({
      before,
      col: before + index,
      day: days[index],
      firstDay,
      row: stop.row,
      takesFocus:
        buttons.current.get(pointKey(stop)) === document.activeElement,
    });
  }

  useLayoutEffect(() => {
    if (stop.takesFocus) {
      buttons.current.get(pointKey(stop))?.focus({ preventScroll: true });
    }
  }, [buttons, stop]);

  const moveTabStop = ({ col, row }: Point) => {
    setStop({ before, col, day: strip[col], firstDay, row, takesFocus: false });
  };

  return { moveTabStop, tabStop: stop };
};
