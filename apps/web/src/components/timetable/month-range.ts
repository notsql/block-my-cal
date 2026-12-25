// UTC, as a date-only ISO string parses as UTC midnight.
const monthFormat = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

// "January 2027", or "January – February 2027" when the days run into another month.
export const monthRange = (firstDay: string, lastDay: string): string =>
  monthFormat.formatRange(new Date(firstDay), new Date(lastDay));
