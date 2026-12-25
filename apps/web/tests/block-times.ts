import { screen, within } from "@testing-library/react";

// The text written inside a timetable's cells, by the name of the cell it is in.
export const blockTimes = (): Record<string, string> => {
  const written: Record<string, string> = {};

  for (const cell of within(screen.getByRole("table")).getAllByRole("cell")) {
    const text = cell.textContent ?? "";

    if (text === "") {
      continue;
    }

    const name = within(cell).getByRole("button").getAttribute("aria-label");
    written[name ?? ""] = text;
  }

  return written;
};
