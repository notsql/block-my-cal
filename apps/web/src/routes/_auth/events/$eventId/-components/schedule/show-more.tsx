import { Button } from "@bmc/ui/components/button";
import { useEffect, useRef } from "react";

// The foot of the phone's list: how many guests are showing, and a button for the next
// lot that also presses itself once scrolled into view, so the list just keeps going.
export const ShowMore = ({
  onMore,
  shown,
  total,
}: {
  onMore: () => void;
  shown: number;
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
      <p
        aria-live="polite"
        className="text-muted-foreground text-sm tabular-nums"
      >
        Showing {shown} of {total}
      </p>
      {hasMore ? (
        <Button onClick={onMore} ref={button} size="sm" variant="ghost">
          Show more
        </Button>
      ) : null}
    </div>
  );
};
