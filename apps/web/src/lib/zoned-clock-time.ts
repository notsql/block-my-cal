const PART_TYPES = ["year", "month", "day", "hour", "minute"] as const;

// A stored deadline is an exact moment; the form edits it as clock time in the event's zone.
export const toZonedClockTime = (instant: Date, timeZone: string): string => {
  const format = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone,
  });
  const parts = new Map(
    format.formatToParts(instant).map((part) => [part.type, part.value])
  );
  const [year, month, day, hour, minute] = PART_TYPES.map((type) =>
    parts.get(type)
  );

  return `${year}-${month}-${day}T${hour}:${minute}`;
};
