import { screen } from "@testing-library/react";
import { onTestFinished } from "vitest";

// jsdom loads no stylesheet, so for one test this gives a timetable's column classes their
// widths on a 390px phone.
const COLUMN_STYLES = `
  .w-10 { width: 40px; }
  .w-12 { width: 48px; }
  .w-15 { width: 60px; }
  .w-16 { width: 64px; }
  .max-sm\\:w-half-beside-10 { width: 175px; }
  .max-sm\\:w-half-beside-15 { width: 165px; }
`;

export const applyColumnStyles = (): void => {
  const style = document.createElement("style");
  style.textContent = COLUMN_STYLES;
  document.head.append(style);

  onTestFinished(() => {
    style.remove();
  });
};

const firstRowWidths = (table: HTMLElement): number[] =>
  [...(table.querySelector("tr")?.children ?? [])].map((column) =>
    Number.parseFloat(getComputedStyle(column).width)
  );

// The widths of the timetable's columns, the times first.
export const gridWidths = (): number[] =>
  firstRowWidths(screen.getByRole("table"));

// The copy of the headings pinned above the timetable on a phone, hidden from assistive tech.
export const pinnedCopy = (): HTMLElement => {
  const grid = screen.getByRole("table");
  const copy = screen
    .getAllByRole("table", { hidden: true })
    .find((table) => table !== grid);

  if (copy === undefined) {
    throw new Error("No pinned copy of the headings");
  }

  return copy;
};

export const pinnedWidths = (): number[] => firstRowWidths(pinnedCopy());
