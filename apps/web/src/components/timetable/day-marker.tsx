import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

import { isWeekend, toCalendarDay } from "@/lib/format";

import type { Range } from "./ranges";
import { addRange, isCovered, removeRange } from "./ranges";

// A day heading that marks every row shown on the day, or clears them once all are marked.
export const DayMarker = ({
  blocks,
  day,
  heading,
  isToday,
  onChange,
  spans,
}: {
  blocks: Range[];
  day: string;
  // The full date, for the button's name.
  heading: string;
  isToday: boolean;
  onChange: (blocks: Range[]) => void;
  // The day's rows, top to bottom.
  spans: Range[];
}) => {
  const [weekday, date] = toCalendarDay(day).split(" ");
  const allMarked = spans.every((span) => isCovered(blocks, span));

  const toggleDay = () => {
    let next = blocks;

    for (const span of spans) {
      next = allMarked ? removeRange(next, span) : addRange(next, span);
    }

    onChange(next);
  };

  return (
    <Button
      aria-label={`${heading}, ${allMarked ? "clear" : "mark"} all day`}
      className={cn(
        "w-full gap-0 px-0 text-sm font-normal tabular-nums",
        isWeekend(day) ? "text-muted-foreground" : "text-foreground"
      )}
      onClick={toggleDay}
      size="sm"
      variant="ghost"
    >
      <span>
        {weekday}{" "}
        <span
          className={cn(
            isToday &&
              "bg-foreground text-background inline-flex size-6 items-center justify-center rounded-full font-medium"
          )}
        >
          {date}
        </span>
      </span>
    </Button>
  );
};
