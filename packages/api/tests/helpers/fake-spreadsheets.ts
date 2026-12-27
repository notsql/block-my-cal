export type CellValue = number | string;

// A spreadsheet service held in memory. It keeps every cell, so a test can read back what
// somebody opening the file would see, however the requests that wrote it were made.
export interface FakeSpreadsheets {
  // A file the organiser already had, with their own tabs in it.
  addFile: (fileId: string, tabs: Record<string, CellValue[][]>) => void;
  // Answers 503 once, to adding a tab of this name or to writing cells on it.
  failOnce: (step: "add" | "write", title: string) => void;
  fetch: typeof globalThis.fetch;
  removeTab: (fileId: string, title: string) => void;
  renameTab: (fileId: string, title: string, to: string) => void;
  // What the tab shows, out to its last cell that is not blank.
  rows: (fileId: string, title: string) => CellValue[][];
  titles: (fileId: string) => string[];
}

// What a cell shows when the service took its text as a formula, which must never happen.
export const EVALUATED = "#EVALUATED";

export const jsonResponse = (status: number, body: unknown = {}): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

// A request the real service would refuse. The message ends up on the failed job.
export class RefusedRequest extends Error {}

export const hasRepeats = (names: string[]): boolean =>
  new Set(names.map((name) => name.toLowerCase())).size < names.length;

export const setCell = <T>(
  cells: T[][],
  row: number,
  column: number,
  value: T
): void => {
  cells[row] ??= [];
  cells[row][column] = value;
};

export const visibleRows = (cells: CellValue[][]): CellValue[][] => {
  const filled = Array.from(cells, (row) =>
    Array.from(row ?? [], (value) => value ?? "")
  );
  const width = Math.max(
    0,
    ...filled.map((row) => row.findLastIndex((value) => value !== "") + 1)
  );
  const height =
    filled.findLastIndex((row) => row.some((value) => value !== "")) + 1;

  return filled
    .slice(0, height)
    .map((row) => Array.from({ length: width }, (_, at) => row[at] ?? ""));
};

export const findTab = <T extends { title: string }>(
  files: Map<string, T[]>,
  fileId: string,
  title: string
): T => {
  const tabs = files.get(fileId) ?? [];
  const found = tabs.find((tab) => tab.title === title);

  if (!found) {
    const titles = tabs.map((tab) => tab.title).join(", ");
    throw new Error(`No tab "${title}" in ${fileId}, only: ${titles}`);
  }

  return found;
};
