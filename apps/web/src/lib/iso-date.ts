const dayParts = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// The date picker works in local days; the API takes "YYYY-MM-DD".
export const toIsoDate = (date: Date): string => {
  const parts = new Map(
    dayParts.formatToParts(date).map((part) => [part.type, part.value])
  );

  return `${parts.get("year")}-${parts.get("month")}-${parts.get("day")}`;
};

// A date-time with no zone parses as local time, so the day stays the day.
export const fromIsoDate = (isoDate: string): Date =>
  new Date(`${isoDate}T00:00`);
