const PART_TYPES = ["year", "month", "day", "hour", "minute"] as const;
const MINUTES_PER_HOUR = 60;
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

const zonedFormats = new Map<string, Intl.DateTimeFormat>();

const zonedFormat = (timeZone: string): Intl.DateTimeFormat => {
  const cached = zonedFormats.get(timeZone);

  if (cached) {
    return cached;
  }

  const format = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  });
  zonedFormats.set(timeZone, format);

  return format;
};

// A stored deadline is an exact moment; the form edits it as clock time in the event's zone.
export const toZonedClockTime = (instant: Date, timeZone: string): string => {
  const parts = new Map(
    zonedFormat(timeZone)
      .formatToParts(instant)
      .map((part) => [part.type, part.value])
  );
  const [year, month, day, hour, minute] = PART_TYPES.map((type) =>
    parts.get(type)
  );

  return `${year}-${month}-${day}T${hour}:${minute}`;
};

// "09:30" → 570.
export const minutesOfDay = (clock: string): number => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);

  return hours * MINUTES_PER_HOUR + minutes;
};

// The clock time as if it were UTC, so two clock times compare as numbers.
const clockAsUtc = (clockTime: string): number =>
  new Date(`${clockTime}:00Z`).getTime();

// How far the zone's clocks run ahead of UTC at one moment.
const offsetAt = (instant: number, timeZone: string): number =>
  clockAsUtc(toZonedClockTime(new Date(instant), timeZone)) - instant;

// Minutes after midnight on a day in the event's zone → the exact moment. Browsers lack
// Temporal, so this follows its default: a skipped time moves forward, a repeated one
// takes the first.
export const fromZonedClockTime = (
  isoDate: string,
  minutes: number,
  timeZone: string
): Date => {
  const wall =
    new Date(`${isoDate}T00:00Z`).getTime() + minutes * MS_PER_MINUTE;
  const before = wall - offsetAt(wall - MS_PER_DAY, timeZone);
  const after = wall - offsetAt(wall + MS_PER_DAY, timeZone);
  const matches = [before, after].filter(
    (instant) => offsetAt(instant, timeZone) === wall - instant
  );

  if (matches.length === 0) {
    return new Date(before);
  }

  return new Date(Math.min(...matches));
};
