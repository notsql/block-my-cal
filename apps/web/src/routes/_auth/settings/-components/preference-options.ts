import { DateFormat, TimeFormat, WeekStart } from "@bmc/models/user";

export interface PreferenceOption<Value extends string> {
  label: string;
  value: Value;
}

export const DATE_OPTIONS: PreferenceOption<DateFormat>[] = [
  { value: DateFormat.DayMonthYear, label: "31/12/2027" },
  { value: DateFormat.MonthDayYear, label: "12/31/2027" },
  { value: DateFormat.YearMonthDay, label: "2027-12-31" },
];

export const TIME_OPTIONS: PreferenceOption<TimeFormat>[] = [
  { value: TimeFormat.TwentyFourHour, label: "18:30" },
  { value: TimeFormat.TwelveHour, label: "6:30 pm" },
];

export const WEEK_OPTIONS: PreferenceOption<WeekStart>[] = [
  { value: WeekStart.Monday, label: "Monday" },
  { value: WeekStart.Sunday, label: "Sunday" },
];
