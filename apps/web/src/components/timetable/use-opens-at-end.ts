import { useState } from "react";

// Whether these days open at their last ones, as they do when swiped back to. Any other way
// of getting there opens them at the first.
export const useOpensAtEnd = (firstDay: string | undefined) => {
  const [opened, setOpened] = useState({ atEnd: false, firstDay });
  const [swipingBack, setSwipingBack] = useState(false);

  if (opened.firstDay !== firstDay) {
    setOpened({ atEnd: swipingBack, firstDay });
    setSwipingBack(false);
  }

  const swipeBack = () => {
    setSwipingBack(true);
  };

  return { opensAtEnd: opened.atEnd, swipeBack };
};
