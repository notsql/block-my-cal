import { useState } from "react";

import {
  DAYS_PER_PAGE,
  hasNextPage,
  pageDays,
  pageWithDay,
} from "./grid-geometry";

// An event's days a page at a time, with those either side to see while sliding there.
export const useDayPages = ({
  endsOn,
  opensOn,
  startsOn,
}: {
  endsOn: string | null;
  // Starts on the page with this day, if it is one of the event's; else on the first.
  opensOn?: string;
  startsOn: string;
}) => {
  const [page, setPage] = useState(() =>
    opensOn === undefined
      ? 0
      : pageWithDay(startsOn, endsOn, opensOn, DAYS_PER_PAGE)
  );

  const daysOn = (at: number): string[] =>
    pageDays(startsOn, endsOn, at, DAYS_PER_PAGE);
  const hasNext = hasNextPage(startsOn, endsOn, page, DAYS_PER_PAGE);
  const hasPrevious = page > 0;

  const showNext = () => {
    setPage(page + 1);
  };
  const showPrevious = () => {
    setPage(page - 1);
  };

  return {
    days: daysOn(page),
    hasNext,
    hasPrevious,
    nextDays: hasNext ? daysOn(page + 1) : undefined,
    previousDays: hasPrevious ? daysOn(page - 1) : undefined,
    showNext,
    showPrevious,
  };
};
