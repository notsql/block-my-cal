import type { Preferences } from "@bmc/models/user";
import {
  DateFormat,
  DEFAULT_PREFERENCES,
  TimeFormat,
  WeekStart,
} from "@bmc/models/user";

const knownOr = <Value extends string>(
  options: Record<string, Value>,
  value: unknown,
  fallback: Value
): Value =>
  Object.values(options).find((option) => option === value) ?? fallback;

// The defaults stand in while nobody is signed in, and for any value not listed.
export const preferencesOf = (user: Partial<Preferences>): Preferences => ({
  dateFormat: knownOr(
    DateFormat,
    user.dateFormat,
    DEFAULT_PREFERENCES.dateFormat
  ),
  timeFormat: knownOr(
    TimeFormat,
    user.timeFormat,
    DEFAULT_PREFERENCES.timeFormat
  ),
  weekStart: knownOr(WeekStart, user.weekStart, DEFAULT_PREFERENCES.weekStart),
});
