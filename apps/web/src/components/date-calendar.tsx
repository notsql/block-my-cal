import { Calendar } from "@bmc/ui/components/calendar";
import type { ComponentProps, KeyboardEvent } from "react";
import { useRef, useState } from "react";

import { CalendarDays } from "./calendar-days";
import { CalendarHeading } from "./calendar-heading";
import { CalendarRoot } from "./calendar-root";
import type { CalendarUnit } from "./calendar-view";
import {
  CalendarViewProvider,
  nearestMonth,
  startOfMonth,
} from "./calendar-view";

const COMPONENTS = {
  MonthCaption: CalendarHeading,
  MonthGrid: CalendarDays,
  Root: CalendarRoot,
};

// Room in the heading for the larger buttons, with the arrows level with them.
const LARGE_CLASSES = {
  month_caption: "flex h-11 w-full items-center justify-center px-8",
  nav: "absolute inset-x-0 top-0 flex h-11 w-full items-center justify-between gap-1",
};

type DateCalendarProps = ComponentProps<typeof Calendar> & {
  endMonth: Date;
  // Larger month and year buttons, for a phone.
  large?: boolean;
  startMonth: Date;
};

// The shadcn calendar, where pressing the month or the year in the heading lists them all in
// place of the days.
export const DateCalendar = ({
  classNames,
  components,
  defaultMonth,
  endMonth,
  large = false,
  month,
  onMonthChange,
  startMonth,
  ...props
}: DateCalendarProps) => {
  const [visited, setVisited] = useState(() => defaultMonth ?? new Date());
  const [listed, setListed] = useState<CalendarUnit | null>(null);
  const opener = useRef<HTMLElement>(null);

  const first = startOfMonth(startMonth);
  const last = startOfMonth(endMonth);
  const shown = nearestMonth(startOfMonth(month ?? visited), first, last);

  const show = (next: Date) => {
    setVisited(next);
    onMonthChange?.(next);
  };
  const close = () => {
    setListed(null);
    opener.current?.focus();
  };
  const choose = (next: Date) => {
    show(next);
    close();
  };
  const closeOnEscape = (event: KeyboardEvent) => {
    if (listed === null || event.key !== "Escape") {
      return;
    }

    event.stopPropagation();
    close();
  };
  const toggle = (unit: CalendarUnit, pressed: HTMLElement) => {
    opener.current = pressed;
    setListed(listed === unit ? null : unit);
  };

  return (
    <CalendarViewProvider
      value={{
        choose,
        closeOnEscape,
        first,
        large,
        last,
        listed,
        shown,
        toggle,
      }}
    >
      <Calendar
        {...props}
        classNames={{ ...(large ? LARGE_CLASSES : undefined), ...classNames }}
        components={{ ...COMPONENTS, ...components }}
        endMonth={endMonth}
        hideNavigation={listed !== null}
        month={shown}
        onMonthChange={show}
        startMonth={startMonth}
      />
    </CalendarViewProvider>
  );
};
