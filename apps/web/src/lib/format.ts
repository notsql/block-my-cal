import { toZonedClockTime } from "./zoned-clock-time";

const MS_PER_MINUTE = 60_000;

// Both formatters work in UTC: a date-only ISO string parses as UTC midnight,
// so the viewer's own time zone can never shift the day or the time.
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

// "2027-01-09" → "09/01/2027".
export const formatDate = (isoDate: string): string =>
  dateFormat.format(new Date(isoDate));

export const formatDateRange = (
  startsOn: string,
  endsOn: string | null
): string => {
  if (endsOn === null) {
    return `From ${formatDate(startsOn)}`;
  }

  return dateFormat.formatRange(new Date(startsOn), new Date(endsOn));
};

// Minutes after midnight → "09:30".
export const formatTime = (minutes: number): string =>
  timeFormat.format(new Date(minutes * MS_PER_MINUTE));

const dayHeadingFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});

// "2027-01-20" → "Wed 20/01".
export const formatDayHeading = (isoDate: string): string => {
  const [, month, day] = isoDate.split("-");

  return `${dayHeadingFormat.format(new Date(isoDate))} ${day}/${month}`;
};

// A stored moment shown in the event's zone: "08/01/2027 18:05".
export const formatDateTime = (instant: Date, timeZone: string): string => {
  const [date = "", time = ""] = toZonedClockTime(instant, timeZone).split("T");

  return `${formatDate(date)} ${time}`;
};

// A meeting in the given zone: "Sat 09/01/2027, 10:00–10:30".
export const formatMeetingTime = (
  startsAt: Date,
  endsAt: Date,
  timeZone: string
): string => {
  const [day = "", start = ""] = toZonedClockTime(startsAt, timeZone).split(
    "T"
  );
  const end = toZonedClockTime(endsAt, timeZone).split("T")[1] ?? "";

  return `${dayHeadingFormat.format(new Date(day))} ${formatDate(day)}, ${start}–${end}`;
};
