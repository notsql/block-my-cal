import type { Calendar } from "@bmc/ui/components/calendar";
import type { ComponentProps, KeyboardEvent } from "react";
import { createContext, use } from "react";

export const MONTHS_PER_YEAR = 12;

export type CalendarComponents = NonNullable<
  ComponentProps<typeof Calendar>["components"]
>;

export const CalendarUnit = {
  Month: "month",
  Year: "year",
} as const;
export type CalendarUnit = (typeof CalendarUnit)[keyof typeof CalendarUnit];

// A list, and the month on show whose heading opened it.
export interface CalendarListing {
  index: number;
  unit: CalendarUnit;
}

export interface CalendarView {
  // Shows the days of this month where the list was, putting the list away.
  choose: (month: Date) => void;
  // Escape puts an open list away, and goes no further to the popover or dialog around it.
  closeOnEscape: (event: KeyboardEvent) => void;
  first: Date;
  // Larger buttons, for a phone.
  large: boolean;
  last: Date;
  // The list open in place of the days, if any.
  listed: CalendarListing | null;
  // Opens a list, or puts it away if it is open already.
  toggle: (listing: CalendarListing, opener: HTMLElement) => void;
}

export interface ShownMonth {
  // Its place among the months on show, from the left.
  index: number;
  month: Date;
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

const CalendarMonthContext = createContext<ShownMonth | null>(null);

export const CalendarMonthProvider = CalendarMonthContext.Provider;

export const useCalendarMonth = (): ShownMonth => {
  const shown = use(CalendarMonthContext);

  if (shown === null) {
    throw new Error("[calendar] used outside a month");
  }

  return shown;
};

const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "long" });

export const monthName = (month: Date): string => monthFormat.format(month);

// Cut from the full name, as British English would shorten September to "Sept".
export const shortMonthName = (month: Date): string =>
  monthName(month).slice(0, 3);

export const startOfMonth = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), 1);

export const addMonths = (month: Date, months: number): Date =>
  new Date(month.getFullYear(), month.getMonth() + months, 1);

// Counting both the first and the last.
export const monthsFrom = (first: Date, last: Date): number =>
  (last.getFullYear() - first.getFullYear()) * MONTHS_PER_YEAR +
  last.getMonth() -
  first.getMonth() +
  1;

// The month itself, or the nearest one from first to last.
export const nearestMonth = (month: Date, first: Date, last: Date): Date => {
  if (month < first) {
    return first;
  }

  return month > last ? last : month;
};
