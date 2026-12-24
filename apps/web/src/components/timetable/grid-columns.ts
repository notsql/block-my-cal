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

// 12-hour times are longer. On a phone, each day takes half of what the times leave.
export const columnWidths = (
  timeFormat: TimeFormat
): { phoneDay: string; phoneScrollPadding: string; time: string } => {
  if (timeFormat === TimeFormat.TwelveHour) {
    return {
      phoneDay: "max-sm:w-half-beside-16",
      phoneScrollPadding: "max-sm:scroll-pl-16",
      time: "w-16",
    };
  }

  return {
    phoneDay: "max-sm:w-half-beside-12",
    phoneScrollPadding: "max-sm:scroll-pl-12",
    time: "w-12",
  };
};
