import type { ComponentProps } from "react";

import { CalendarHeadingButton } from "./calendar-heading-button";
import type { CalendarComponents } from "./calendar-view";
import { CalendarUnit, monthName, shortMonthName } from "./calendar-view";

// The calendar's own caption stays for screen readers, which hear it change with the month.
export const CalendarHeading = ({
  calendarMonth,
  children,
  displayIndex: _,
  ...props
}: ComponentProps<NonNullable<CalendarComponents["MonthCaption"]>>) => {
  const { date } = calendarMonth;
  const year = String(date.getFullYear());

  return (
    <div {...props}>
      <CalendarHeadingButton
        name={monthName(date)}
        text={shortMonthName(date)}
        unit={CalendarUnit.Month}
      />
      <CalendarHeadingButton name={year} text={year} unit={CalendarUnit.Year} />
      <span className="sr-only">{children}</span>
    </div>
  );
};
