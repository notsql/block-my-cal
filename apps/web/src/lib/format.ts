import type { Preferences } from "@bmc/models/user";
import { DateFormat, TimeFormat, WeekStart } from "@bmc/models/user";

import { minutesOfDay, toZonedClockTime } from "./zoned-clock-time";

const MINUTES_PER_HOUR = 60;
const MS_PER_MINUTE = 60_000;
const HOURS_PER_HALF_DAY = 12;
const SATURDAY = 6;

// These work in UTC: a date-only ISO string parses as UTC midnight,
// so the viewer's own time zone can never shift the day or the time.
const clockFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

const weekdayFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});

// What the browser puts between two dates in British English, thin spaces included.
const RANGE_SEPARATOR =
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC" })
    .formatRangeToParts(new Date("2027-01-09"), new Date("2028-02-10"))
    .find(({ source }) => source === "shared")?.value ?? " – ";

interface DateOrder {
  full: (year: string, month: string, day: string) => string;
  short: (month: string, day: string) => string;
}

const DATE_ORDER: Record<DateFormat, DateOrder> = {
  [DateFormat.DayMonthYear]: {
    full: (year, month, day) => `${day}/${month}/${year}`,
    short: (month, day) => `${day}/${month}`,
  },
  [DateFormat.MonthDayYear]: {
    full: (year, month, day) => `${month}/${day}/${year}`,
    short: (month, day) => `${month}/${day}`,
  },
  [DateFormat.YearMonthDay]: {
    full: (year, month, day) => `${year}-${month}-${day}`,
    short: (month, day) => `${month}-${day}`,
  },
};

// "18:05" → "6:05 pm".
const toTwelveHour = (clock: string): string => {
  const [hours = "", minutes = ""] = clock.split(":");
  const hour = Number(hours);
  const half = hour < HOURS_PER_HALF_DAY ? "am" : "pm";

  return `${hour % HOURS_PER_HALF_DAY || HOURS_PER_HALF_DAY}:${minutes} ${half}`;
};

// Minutes after midnight → "09:30", whatever anyone prefers: for values, not for people.
export const toClock = (minutes: number): string =>
  clockFormat.format(new Date(minutes * MS_PER_MINUTE));

// "2027-01-09" → "Sat 9", as a calendar heads its days, whatever anyone prefers.
export const toCalendarDay = (isoDate: string): string => {
  const date = new Date(isoDate);

  return `${weekdayFormat.format(date)} ${date.getUTCDate()}`;
};

export const isWeekend = (isoDate: string): boolean =>
  new Date(isoDate).getUTCDay() % SATURDAY === 0;

// Everything that writes a date or time, in one person's chosen format.
export const createFormat = ({
  dateFormat,
  timeFormat,
  weekStart,
}: Preferences) => {
  const order = DATE_ORDER[dateFormat];

  // "2027-01-09" → "09/01/2027".
  const formatDate = (isoDate: string): string => {
    const [year = "", month = "", day = ""] = isoDate.split("-");

    return order.full(year, month, day);
  };

  const formatDateRange = (startsOn: string, endsOn: string | null): string => {
    if (endsOn === null) {
      return `From ${formatDate(startsOn)}`;
    }

    if (startsOn === endsOn) {
      return formatDate(startsOn);
    }

    return `${formatDate(startsOn)}${RANGE_SEPARATOR}${formatDate(endsOn)}`;
  };

  // "2027-01-20" → "Wed 20/01".
  const formatDayHeading = (isoDate: string): string => {
    const [, month = "", day = ""] = isoDate.split("-");

    return `${weekdayFormat.format(new Date(isoDate))} ${order.short(month, day)}`;
  };

  // Minutes after midnight → "09:30".
  const formatTime = (minutes: number): string => {
    const clock = toClock(minutes);

    return timeFormat === TimeFormat.TwelveHour ? toTwelveHour(clock) : clock;
  };

  // Minutes after midnight → "09:00", or "9 am" and "9:30 am", as a calendar labels its rows.
  const formatRowTime = (minutes: number): string => {
    const time = formatTime(minutes);

    return timeFormat === TimeFormat.TwelveHour
      ? time.replace(":00", "")
      : time;
  };

  // An hour alone, as a list of hours names it: "09", or "9 am".
  const formatHour = (hour: number): string => {
    const clock = toClock(hour * MINUTES_PER_HOUR);

    return timeFormat === TimeFormat.TwelveHour
      ? toTwelveHour(clock).replace(":00", "")
      : clock.replace(":00", "");
  };

  // A stored moment shown in the event's zone: "08/01/2027 18:05".
  const formatDateTime = (instant: Date, timeZone: string): string => {
    const [date = "", clock = ""] = toZonedClockTime(instant, timeZone).split(
      "T"
    );

    return `${formatDate(date)} ${formatTime(minutesOfDay(clock))}`;
  };

  // A meeting in the given zone: "Sat 09/01/2027, 10:00–10:30".
  const formatMeetingTime = (
    startsAt: Date,
    endsAt: Date,
    timeZone: string
  ): string => {
    const [day = "", start = ""] = toZonedClockTime(startsAt, timeZone).split(
      "T"
    );
    const [, end = ""] = toZonedClockTime(endsAt, timeZone).split("T");
    const weekday = weekdayFormat.format(new Date(day));

    return `${weekday} ${formatDate(day)}, ${formatTime(minutesOfDay(start))}–${formatTime(minutesOfDay(end))}`;
  };

  return {
    formatDate,
    formatDateRange,
    formatDateTime,
    formatDayHeading,
    formatHour,
    formatMeetingTime,
    formatRowTime,
    formatTime,
    // 12-hour times are longer, so narrow columns make room for them.
    timeFormat,
    weekStartsOn: weekStart === WeekStart.Sunday ? (0 as const) : (1 as const),
  };
};

export type Format = ReturnType<typeof createFormat>;
