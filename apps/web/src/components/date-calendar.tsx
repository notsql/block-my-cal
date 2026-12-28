import { Calendar } from "@bmc/ui/components/calendar";
import type { ComponentProps, KeyboardEvent } from "react";
import { useRef, useState } from "react";

import { CalendarDays } from "./calendar-days";
import { CalendarHeading } from "./calendar-heading";
import { CalendarMonth } from "./calendar-month";
import { CalendarRoot } from "./calendar-root";
import type { CalendarListing } from "./calendar-view";
import {
  addMonths,
  CalendarViewProvider,
  monthsFrom,
  nearestMonth,
  startOfMonth,
} from "./calendar-view";

const COMPONENTS = {
  Month: CalendarMonth,
  MonthCaption: CalendarHeading,
  MonthGrid: CalendarDays,
  Root: CalendarRoot,
};

// Room in the heading for the larger buttons, with the arrows level with them.
const LARGE_CLASSES = {
  month_caption: "flex h-11 w-full items-center justify-center px-8",
  nav: "absolute inset-x-0 top-0 flex h-11 w-full items-center justify-between gap-1",
};

// Always beside each other, where the calendar's own would stack below md.
const SIDE_BY_SIDE_CLASSES = { months: "relative flex flex-row gap-4" };

type DateCalendarProps = ComponentProps<typeof Calendar> & {
  endMonth: Date;
  // Larger month and year buttons, for a phone.
  large?: boolean;
  // How many months to show side by side, one unless given. Several show only their own days.
  numberOfMonths?: number;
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
  numberOfMonths = 1,
  onMonthChange,
  startMonth,
  ...props
}: DateCalendarProps) => {
  const [visited, setVisited] = useState(() => defaultMonth ?? new Date());
  const [listed, setListed] = useState<CalendarListing | null>(null);
  const opener = useRef<HTMLElement>(null);

  const first = startOfMonth(startMonth);
  const last = startOfMonth(endMonth);
  const monthCount = Math.min(numberOfMonths, monthsFrom(first, last));
  // The leftmost, held back so that the rest stay in range too.
  const shown = nearestMonth(
    startOfMonth(month ?? visited),
    first,
    addMonths(last, 1 - monthCount)
  );

  const show = (next: Date) => {
    setVisited(next);
    onMonthChange?.(next);
  };
  const close = () => {
    setListed(null);
    opener.current?.focus();
  };
  const choose = (next: Date) => {
    show(addMonths(next, -(listed?.index ?? 0)));
    close();
  };
  const closeOnEscape = (event: KeyboardEvent) => {
    if (listed === null || event.key !== "Escape") {
      return;
    }

    event.stopPropagation();
    close();
  };
  const toggle = (listing: CalendarListing, pressed: HTMLElement) => {
    opener.current = pressed;
    setListed((open) =>
      open?.index === listing.index && open.unit === listing.unit
        ? null
        : listing
    );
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
        toggle,
      }}
    >
      <Calendar
        showOutsideDays={monthCount === 1}
        {...props}
        classNames={{
          ...(large ? LARGE_CLASSES : undefined),
          ...(monthCount > 1 ? SIDE_BY_SIDE_CLASSES : undefined),
          ...classNames,
        }}
        components={{ ...COMPONENTS, ...components }}
        endMonth={endMonth}
        hideNavigation={listed !== null}
        month={shown}
        numberOfMonths={monthCount}
        onMonthChange={show}
        startMonth={startMonth}
      />
    </CalendarViewProvider>
  );
};
