import { screen, within } from "@testing-library/react";

// The text written inside a timetable's cells, by the name of the cell it is in.
export const blockTimes = (): Record<string, string> => {
  const written: Record<string, string> = {};

  for (const cell of within(screen.getByRole("table")).getAllByRole("cell")) {
    const text = cell.textContent ?? "";

    if (text === "") {
      continue;
    }

    // A selected block's handles are buttons too, but only the cell's own can be pressed in.
    const own = within(cell)
      .getAllByRole("button")
      .find((button) => button.hasAttribute("aria-pressed"));
    written[own?.getAttribute("aria-label") ?? ""] = text;
  }

  return written;
};
