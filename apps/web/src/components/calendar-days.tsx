import { cn } from "@bmc/ui/lib/utils";
import type { ComponentProps } from "react";

import { CalendarList } from "./calendar-list";
import type { CalendarComponents } from "./calendar-view";
import { useCalendarView } from "./calendar-view";

// The days, or a list over them. The days then keep their space, out of sight and reach.
export const CalendarDays = ({
  className,
  ...props
}: ComponentProps<NonNullable<CalendarComponents["MonthGrid"]>>) => {
  const { listed, shown } = useCalendarView();
  const covered = listed !== null;

  return (
    <div className="relative w-full">
      <table
        {...props}
        aria-hidden={covered}
        className={cn(className, covered && "invisible")}
        inert={covered}
      />
      {covered ? (
        <CalendarList key={listed} shown={shown} unit={listed} />
      ) : null}
    </div>
  );
};
