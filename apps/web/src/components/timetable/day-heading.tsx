import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import type { MouseEvent } from "react";

import { useFormat } from "@/components/use-format";

import { DayFace } from "./day-face";
import type { Range } from "./ranges";
import { isCovered, toggleRanges } from "./ranges";

// A tap on the copy would leave focus on something hidden from assistive tech.
const keepFocus = (event: MouseEvent) => {
  event.preventDefault();
};

// A day heading that fills every span on the day, or clears them once all are filled.
// Without any, it is only text.
export const DayHeading = ({
  actions,
  blocks,
  day,
  isPinnedCopy = false,
  isToday,
  onChange,
  spans,
}: {
  // What a press does, for the button's name.
  actions: { clear: string; fill: string };
  blocks: Range[];
  day: string;
  // The copy a phone pins: it takes taps, but the real heading takes the keyboard.
  isPinnedCopy?: boolean;
  isToday: boolean;
  onChange: (blocks: Range[]) => void;
  spans: Range[];
}) => {
  const { formatDayHeading } = useFormat();
  const face = <DayFace day={day} isToday={isToday} />;

  if (spans.length === 0) {
    return face;
  }

  const allFilled = spans.every((span) => isCovered(blocks, span));

  const toggleDay = () => {
    onChange(toggleRanges(blocks, spans));
  };

  return (
    <Button
      aria-label={`${formatDayHeading(day)}, ${allFilled ? actions.clear : actions.fill}`}
      className={cn("w-full px-0", isPinnedCopy && "flex h-10 rounded-none")}
      onClick={toggleDay}
      onMouseDown={isPinnedCopy ? keepFocus : undefined}
      size="sm"
      tabIndex={isPinnedCopy ? -1 : undefined}
      variant="ghost"
    >
      {face}
    </Button>
  );
};
