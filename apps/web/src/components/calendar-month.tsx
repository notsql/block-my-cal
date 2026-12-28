import type { ComponentProps } from "react";

import type { CalendarComponents } from "./calendar-view";
import { CalendarMonthProvider } from "./calendar-view";

// One month on show, which its heading and days read back to know which they belong to.
export const CalendarMonth = ({
  calendarMonth,
  displayIndex,
  ...props
}: ComponentProps<NonNullable<CalendarComponents["Month"]>>) => (
  <CalendarMonthProvider
    value={{ index: displayIndex, month: calendarMonth.date }}
  >
    <div {...props} />
  </CalendarMonthProvider>
);
