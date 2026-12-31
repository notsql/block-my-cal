import { useState } from "react";

import { toZonedClockTime } from "@/lib/zoned-clock-time";

import { addDays, hasNextPage, pageWithDay } from "./grid-geometry";

// An event's days one at a time, from today if it is one of them, else from the first.
export const useEventDay = ({
  endsOn,
  startsOn,
  timeZone,
}: {
  endsOn: string | null;
  startsOn: string;
  timeZone: string;
}) => {
  const [daysIn, setDaysIn] = useState(() => {
    const [today = startsOn] = toZonedClockTime(new Date(), timeZone).split(
      "T"
    );

    return pageWithDay(startsOn, endsOn, today, 1);
  });

  const showNext = () => {
    setDaysIn(daysIn + 1);
  };
  const showPrevious = () => {
    setDaysIn(daysIn - 1);
  };

  return {
    day: addDays(startsOn, daysIn),
    hasNext: hasNextPage(startsOn, endsOn, daysIn, 1),
    hasPrevious: daysIn > 0,
    showNext,
    showPrevious,
  };
};
