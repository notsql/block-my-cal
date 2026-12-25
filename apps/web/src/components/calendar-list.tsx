import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import { cn } from "@bmc/ui/lib/utils";
import { useLayoutEffect, useRef } from "react";

import { CHOICES, LIST_NAMES } from "./calendar-choices";
import { CalendarUnit, useCalendarView } from "./calendar-view";

// Every month of the shown year, or every year in range, over the days' own space.
export const CalendarList = ({
  shown,
  unit,
}: {
  shown: Date;
  unit: CalendarUnit;
}) => {
  const { choose, closeOnEscape, first, large, last } = useCalendarView();
  const ref = useRef<HTMLDivElement>(null);
  const choices = CHOICES[unit](shown, first, last);
  // Pressing the shown one reports none: its days are shown again.
  const change = ([text]: string[]) => {
    choose(choices.find((choice) => choice.text === text)?.month ?? shown);
  };

  // Also scrolls the shown year into view.
  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }, []);

  return (
    <div
      className="animate-in fade-in-0 absolute inset-0 overflow-y-auto duration-150"
      ref={ref}
    >
      <ToggleGroup
        aria-label={LIST_NAMES[unit]}
        className={cn(
          "grid min-h-full w-full grid-cols-3 p-1",
          // The twelve months always fill the space; a few years would drift apart in it.
          unit === CalendarUnit.Month ? "content-evenly" : "content-start"
        )}
        onKeyDown={closeOnEscape}
        onValueChange={change}
        value={choices.filter((choice) => choice.shown).map(({ text }) => text)}
      >
        {choices.map(({ disabled, name, text }) => (
          <ToggleGroupItem
            aria-label={name}
            className={cn(
              "aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground tabular-nums",
              large && "h-11"
            )}
            disabled={disabled}
            key={text}
            value={text}
          >
            {text}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
};
