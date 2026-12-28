import { cn } from "@bmc/ui/lib/utils";
import type { ComponentProps } from "react";

import { CalendarList } from "./calendar-list";
import type { CalendarComponents } from "./calendar-view";
import { useCalendarMonth, useCalendarView } from "./calendar-view";

// A month's days, or a list over them. While any list is open, every month's days keep their
// space, out of sight and reach.
export const CalendarDays = ({
  className,
  ...props
}: ComponentProps<NonNullable<CalendarComponents["MonthGrid"]>>) => {
  const { listed } = useCalendarView();
  const { index, month } = useCalendarMonth();
  const covered = listed !== null;

  return (
    <div className="relative w-full">
      <table
        {...props}
        aria-hidden={covered}
        className={cn(className, covered && "invisible")}
        inert={covered}
      />
      {listed?.index === index ? (
        <CalendarList key={listed.unit} shown={month} unit={listed.unit} />
      ) : null}
    </div>
  );
};
