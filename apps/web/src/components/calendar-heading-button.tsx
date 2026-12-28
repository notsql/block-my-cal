import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import type { MouseEvent } from "react";

import type { CalendarUnit } from "./calendar-view";
import { useCalendarMonth, useCalendarView } from "./calendar-view";

// The shown month or year, which opens the list of the others.
export const CalendarHeadingButton = ({
  name,
  text,
  unit,
}: {
  name: string;
  text: string;
  unit: CalendarUnit;
}) => {
  const { closeOnEscape, large, listed, toggle } = useCalendarView();
  const { index } = useCalendarMonth();
  const expanded = listed?.index === index && listed.unit === unit;
  const press = (event: MouseEvent<HTMLButtonElement>) => {
    toggle({ index, unit }, event.currentTarget);
  };

  return (
    <Button
      aria-expanded={expanded}
      aria-label={`Choose the ${unit}, ${name}`}
      // Positioned, to sit above the row of arrows that spans the heading.
      className={cn("relative gap-1 px-2 tabular-nums", large && "h-11 px-3")}
      onClick={press}
      onKeyDown={closeOnEscape}
      size="sm"
      variant="ghost"
    >
      {text}
      <ChevronDownIcon
        aria-hidden="true"
        className={cn(
          "text-muted-foreground size-3.5 transition-transform",
          expanded && "rotate-180"
        )}
      />
    </Button>
  );
};
