import { useState } from "react";

// Which of these days they open at. The calendar's first days open at `opensOn`, if it is one
// of them. Days swiped back to open at their last, and any others at their first.
export const useOpeningDay = (days: string[], opensOn: string | undefined) => {
  const [firstDay] = days;
  const [opened, setOpened] = useState(() => ({
    at: opensOn === undefined ? 0 : Math.max(days.indexOf(opensOn), 0),
    firstDay,
  }));
  const [swipingBack, setSwipingBack] = useState(false);

  if (opened.firstDay !== firstDay) {
    setOpened({ at: swipingBack ? days.length - 1 : 0, firstDay });
    setSwipingBack(false);
  }

  const swipeBack = () => {
    setSwipingBack(true);
  };

  return { opensAt: opened.at, swipeBack };
};
