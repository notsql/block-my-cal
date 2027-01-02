import { useMemo } from "react";

import { useWideTimetable } from "./use-wide-timetable";

export interface DayStrip {
  // How many of them come before the week's own.
  before: number;
  strip: string[];
}

// The days a timetable has columns for: the week's own and, on a phone, those either side, so
// it scrolls on into them.
export const useDayStrip = ({
  days,
  nextDays,
  previousDays,
}: {
  days: string[];
  nextDays?: string[];
  previousDays?: string[];
}): DayStrip => {
  const wide = useWideTimetable();

  return useMemo(() => {
    if (wide) {
      return { before: 0, strip: days };
    }

    return {
      before: previousDays?.length ?? 0,
      strip: [...(previousDays ?? []), ...days, ...(nextDays ?? [])],
    };
  }, [days, nextDays, previousDays, wide]);
};
