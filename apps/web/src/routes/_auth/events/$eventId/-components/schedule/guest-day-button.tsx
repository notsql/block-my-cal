import { CalendarDayButton } from "@bmc/ui/components/calendar";
import type { ComponentProps } from "react";

import { pickedName } from "@/components/clock-option";
import { DayDot } from "@/components/timetable/day-dot";
import { DayState } from "@/components/timetable/day-state";

// A calendar day with a dot under its date when it is one the guests picked.
export const GuestDayButton = ({
  children,
  ...props
}: ComponentProps<typeof CalendarDayButton>) => {
  const isPicked = props.modifiers.chosen === true;
  const name = props["aria-label"] ?? "";

  return (
    <CalendarDayButton
      {...props}
      aria-label={pickedName(name, isPicked) ?? props["aria-label"]}
    >
      {children}
      {isPicked ? (
        // Off the flow, so that the date stays level with the others. The button fades its spans.
        <DayDot
          className="in-data-[selected-single=true]:bg-primary-foreground absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 opacity-100!"
          state={DayState.Free}
        />
      ) : null}
    </CalendarDayButton>
  );
};
