import { z } from "zod";

export const DateFormat = {
  DayMonthYear: "dmy",
  MonthDayYear: "mdy",
  YearMonthDay: "ymd",
} as const;
export type DateFormat = (typeof DateFormat)[keyof typeof DateFormat];

export const TimeFormat = {
  TwentyFourHour: "24h",
  TwelveHour: "12h",
} as const;
export type TimeFormat = (typeof TimeFormat)[keyof typeof TimeFormat];

export const WeekStart = {
  Monday: "monday",
  Sunday: "sunday",
} as const;
export type WeekStart = (typeof WeekStart)[keyof typeof WeekStart];

// How a signed-in person's own screens write dates and times.
export interface Preferences {
  dateFormat: DateFormat;
  timeFormat: TimeFormat;
  weekStart: WeekStart;
}

export const DEFAULT_PREFERENCES: Preferences = {
  dateFormat: DateFormat.DayMonthYear,
  timeFormat: TimeFormat.TwentyFourHour,
  weekStart: WeekStart.Monday,
};

// The preferences as Better Auth's additional user fields, for its server and its client.
export const PREFERENCE_FIELDS = {
  dateFormat: {
    type: Object.values(DateFormat),
    defaultValue: DEFAULT_PREFERENCES.dateFormat,
    validator: { input: z.enum(DateFormat) },
  },
  timeFormat: {
    type: Object.values(TimeFormat),
    defaultValue: DEFAULT_PREFERENCES.timeFormat,
    validator: { input: z.enum(TimeFormat) },
  },
  weekStart: {
    type: Object.values(WeekStart),
    defaultValue: DEFAULT_PREFERENCES.weekStart,
    validator: { input: z.enum(WeekStart) },
  },
};
