import { Button } from "@bmc/ui/components/button";

import { DayFace } from "./day-face";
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
      className="w-full px-0"
      onClick={toggleDay}
      size="sm"
      variant="ghost"
    >
      <DayFace day={day} isToday={isToday} />
    </Button>
  );
};
