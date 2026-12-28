import { useState } from "react";

import { addMonths, monthsFrom } from "@/components/calendar-view";
import { DateCalendar } from "@/components/date-calendar";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";
import { useFormat } from "@/components/use-format";
import { calendarRange } from "@/lib/calendar-range";
import { fromIsoDate, toIsoDate } from "@/lib/iso-date";

import type { DateSpan } from "./span-modifiers";
import { spanModifiers } from "./span-modifiers";

interface PickerCalendarProps {
  // Days before this "YYYY-MM-DD" cannot be picked.
  from?: string;
  onPick: (isoDate: string) => void;
  // Shaded in the calendar, for a date that starts or ends it.
  span?: DateSpan;
  // Shows two months side by side, where there is room for them.
  twoMonths?: boolean;
  // "YYYY-MM-DD", or "" when nothing is picked yet.
  value: string;
}

const dateOf = (isoDate = ""): Date | undefined =>
  isoDate === "" ? undefined : fromIsoDate(isoDate);

// Where two months show, a date in a later month than the earliest is on the right, so that the
// days leading up to it are in view.
const leftMonth = (
  selected: Date | undefined,
  earliest: Date | undefined,
  monthCount: number
): Date | undefined => {
  if (selected === undefined || earliest === undefined) {
    return selected ?? earliest;
  }

  return monthCount > 1 && monthsFrom(earliest, selected) > 1
    ? addMonths(selected, -1)
    : selected;
};

// A date picker's calendar, mounted each time it opens.
export const PickerCalendar = ({
  from,
  onPick,
  span,
  twoMonths = false,
  value,
}: PickerCalendarProps) => {
  const { weekStartsOn } = useFormat();
  const wide = useWideTimetable();
  // Kept from when it opened, so that a pick which leaves it open never moves the months.
  const [{ endMonth, startMonth }] = useState(() =>
    calendarRange({ from, now: new Date(), value })
  );
  const selected = dateOf(value);
  const earliest = dateOf(from);
  const monthCount = twoMonths && wide ? 2 : 1;

  const handleSelect = (day: Date) => {
    onPick(toIsoDate(day));
  };

  return (
    <DateCalendar
      className="w-full"
      defaultMonth={leftMonth(selected, earliest, monthCount)}
      disabled={earliest === undefined ? undefined : { before: earliest }}
      endMonth={endMonth}
      mode="single"
      modifiers={spanModifiers(span)}
      numberOfMonths={monthCount}
      onSelect={handleSelect}
      required
      selected={selected}
      startMonth={startMonth}
      weekStartsOn={weekStartsOn}
    />
  );
};
