import type { Calendar } from "@bmc/ui/components/calendar";
import type { ComponentProps, KeyboardEvent } from "react";
import { createContext, use } from "react";

export type CalendarComponents = NonNullable<
  ComponentProps<typeof Calendar>["components"]
>;

export const CalendarUnit = {
  Month: "month",
  Year: "year",
} as const;
export type CalendarUnit = (typeof CalendarUnit)[keyof typeof CalendarUnit];

export interface CalendarView {
  // Shows the days of this month, putting the list away.
  choose: (month: Date) => void;
  // Escape puts an open list away, and goes no further to the popover or dialog around it.
  closeOnEscape: (event: KeyboardEvent) => void;
  first: Date;
  // Larger buttons, for a phone.
  large: boolean;
  last: Date;
  // The list open in place of the days, if any.
  listed: CalendarUnit | null;
  // The month on show.
  shown: Date;
  // Opens a unit's list, or puts it away if it is open already.
  toggle: (unit: CalendarUnit, opener: HTMLElement) => void;
}

const CalendarViewContext = createContext<CalendarView | null>(null);

export const CalendarViewProvider = CalendarViewContext.Provider;

export const useCalendarView = (): CalendarView => {
  const view = use(CalendarViewContext);

  if (view === null) {
    throw new Error("[calendar] used outside DateCalendar");
  }

  return view;
};

const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long" });

export const monthName = (month: Date): string => monthFormat.format(month);

// Cut from the full name, as British English would shorten September to "Sept".
export const shortMonthName = (month: Date): string =>
  monthName(month).slice(0, 3);

export const startOfMonth = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), 1);

// The month itself, or the nearest one from first to last.
export const nearestMonth = (month: Date, first: Date, last: Date): Date => {
  if (month < first) {
    return first;
  }

  return month > last ? last : month;
};
