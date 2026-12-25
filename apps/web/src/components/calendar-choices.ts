import {
  CalendarUnit,
  monthName,
  nearestMonth,
  shortMonthName,
} from "./calendar-view";

const MONTHS_PER_YEAR = 12;

interface CalendarChoice {
  disabled: boolean;
  // The month its button leads to.
  month: Date;
  name?: string;
  shown: boolean;
  text: string;
}

export const LIST_NAMES: Record<CalendarUnit, string> = {
  [CalendarUnit.Month]: "Months",
  [CalendarUnit.Year]: "Years",
};

const monthChoices = (shown: Date, first: Date, last: Date): CalendarChoice[] =>
  Array.from({ length: MONTHS_PER_YEAR }, (_, index) => {
    const month = new Date(shown.getFullYear(), index, 1);

    return {
      disabled: month < first || month > last,
      month,
      name: monthName(month),
      shown: index === shown.getMonth(),
      text: shortMonthName(month),
    };
  });

// Each year leads to the same month in it, or the nearest in range.
const yearChoices = (
  shown: Date,
  first: Date,
  last: Date
): CalendarChoice[] => {
  const firstYear = first.getFullYear();

  return Array.from(
    { length: last.getFullYear() - firstYear + 1 },
    (_, index) => {
      const year = firstYear + index;

      return {
        disabled: false,
        month: nearestMonth(new Date(year, shown.getMonth(), 1), first, last),
        shown: year === shown.getFullYear(),
        text: String(year),
      };
    }
  );
};

export const CHOICES = {
  [CalendarUnit.Month]: monthChoices,
  [CalendarUnit.Year]: yearChoices,
};
