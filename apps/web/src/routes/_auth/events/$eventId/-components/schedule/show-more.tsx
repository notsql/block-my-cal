import { Button } from "@bmc/ui/components/button";
import { useEffect, useRef } from "react";

import { ScheduleNote } from "./schedule-note";

// The foot of the phone's list: how many guests are showing, the time zone, and a button for the next
// lot that also presses itself once scrolled into view, so the list just keeps going.
export const ShowMore = ({
  onMore,
  shown,
  timeZone,
  total,
}: {
  onMore: () => void;
  shown: number;
  timeZone: string;
  total: number;
}) => {
  const button = useRef<HTMLButtonElement>(null);
  const hasMore = shown < total;

  useEffect(() => {
    const target = button.current;

    if (
      !hasMore ||
      target === null ||
      typeof IntersectionObserver !== "function"
    ) {
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some(({ isIntersecting }) => isIntersecting)) {
        onMore();
      }
    });
    observer.observe(target);

    return () => {
      observer.disconnect();
    };
  }, [hasMore, onMore]);

  return (
    <div className="flex items-center justify-between gap-3">
      <ScheduleNote
        count={
          <span aria-live="polite" className="tabular-nums">
            Showing {shown} of {total}
          </span>
        }
        timeZone={timeZone}
      />
      {hasMore ? (
        <Button onClick={onMore} ref={button} size="sm" variant="ghost">
          Show more
        </Button>
      ) : null}
    </div>
  );
};
