import { useState } from "react";

import { DAYS_PER_PAGE, hasNextPage, pageDays } from "./grid-geometry";

// An event's days a page at a time, with those either side to see while sliding there.
export const useDayPages = ({
  endsOn,
  startsOn,
}: {
  endsOn: string | null;
  startsOn: string;
}) => {
  const [page, setPage] = useState(0);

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
