import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

import type { DayStates } from "./day-state";
import { stateOn } from "./day-state";
import { WeekDayFace } from "./week-day-face";
import { WEEK_DAY_CLASS, WEEK_PAGE_CLASS } from "./week-row-classes";

// A neighbouring week, to see while sliding. Its days only work once it is the week shown.
export const WeekCopy = ({
  days,
  dayStates,
}: {
  days: string[];
  dayStates?: DayStates;
}) => (
  <div aria-hidden="true" className={WEEK_PAGE_CLASS}>
    {days.map((day) => (
      <span
        className={cn(buttonVariants({ variant: "ghost" }), WEEK_DAY_CLASS)}
        key={day}
      >
        <WeekDayFace day={day} state={dayStates && stateOn(dayStates, day)} />
      </span>
    ))}
  </div>
);
