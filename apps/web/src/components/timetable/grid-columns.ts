import { TimeFormat } from "@bmc/models/user";

// As many days as a phone shows at once; any more scroll sideways.
export const DAYS_ON_SCREEN = 2;

export const daysOverflow = (days: string[]): boolean =>
  days.length > DAYS_ON_SCREEN;

// Whether a sideways swipe has anywhere to go, in these days or beyond them.
export const daysSwipe = (
  days: string[],
  beyond: { onNextDays?: () => void; onPreviousDays?: () => void }
): boolean =>
  daysOverflow(days) ||
  beyond.onNextDays !== undefined ||
  beyond.onPreviousDays !== undefined;

export interface ColumnWidths {
  phoneDay: string;
  phoneScrollPadding: string;
  time: string;
}

// "12 pm" and "12:40" need less room than "12:40 pm". On a phone, each day takes half of what
// the times leave.
export const paintingWidths = (
  hoursOnly: boolean,
  timeFormat: TimeFormat
): ColumnWidths => {
  if (hoursOnly || timeFormat === TimeFormat.TwentyFourHour) {
    return {
      phoneDay: "max-sm:w-half-beside-10",
      phoneScrollPadding: "max-sm:scroll-pl-10",
      time: "w-10",
    };
  }

  return {
    phoneDay: "max-sm:w-half-beside-15",
    phoneScrollPadding: "max-sm:scroll-pl-15",
    time: "w-15",
  };
};

export const pickingTimeWidth = (timeFormat: TimeFormat): string =>
  timeFormat === TimeFormat.TwelveHour ? "w-16" : "w-12";
