// A table written to a tab, the same on a Google Sheet and in an Excel workbook.

export type SheetColumn =
  | { name: string; type: "date" | "text" }
  | { name: string; type: "choice"; options: string[] };

export interface SheetTable {
  columns: SheetColumn[];
  // No header row. Numbers are dates, as spreadsheet serial numbers.
  rows: (number | string)[][];
}

// Spreadsheets hold a date as the number of days since this one.
const SERIAL_START = Temporal.PlainDate.from("1899-12-30");

export const serialDateOf = (instant: Date, timeZone: string): number => {
  const date = Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timeZone)
    .toPlainDate();

  return SERIAL_START.until(date, { largestUnit: "day" }).days;
};

export const clockFor = (timeZone: string): Intl.DateTimeFormat =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

// Half of a character that takes two units, left behind when a cut falls between them.
const SPLIT_CHARACTER = /[\uD800-\uDBFF]$/u;

export const cutText = (text: string, limit: number): string =>
  text.length <= limit
    ? text
    : text.slice(0, limit).replace(SPLIT_CHARACTER, "");
