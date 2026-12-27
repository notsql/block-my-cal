import { cn } from "@bmc/ui/lib/utils";

import { DayDot } from "./day-dot";
import type { DayState } from "./day-state";

// UTC, as a date-only ISO string parses as UTC midnight.
const letterFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "narrow",
  timeZone: "UTC",
});

// A day as the week row writes it: its weekday's letter over its number,
// with a dot or tick under it for its state, if it has one.
export const WeekDayFace = ({
  day,
  state,
}: {
  day: string;
  state?: DayState;
}) => {
  const date = new Date(day);

  return (
    <>
      <span className="text-muted-foreground text-xs font-normal">
        {letterFormat.format(date)}
      </span>
      {/* A shorter line leaves the dot room, so the row is as tall with dots as without. */}
      <span className={cn("text-base tabular-nums", state && "leading-5")}>
        {date.getUTCDate()}
      </span>
      {state ? <DayDot className="size-1.5" state={state} /> : null}
    </>
  );
};
