import { fireEvent, screen, within } from "@testing-library/react";

type Unit = "month" | "year";
// Which of two months shown side by side. A single month is the left one.
type Side = "left" | "right";

const HEADINGS = {
  month: /^Choose the month, /u,
  year: /^Choose the year, /u,
};
const GROUPS = { month: "Months", year: "Years" };

// The button in a calendar's heading that shows, and opens the list of, months or years.
export const heading = async (
  unit: Unit,
  side: Side = "left"
): Promise<HTMLElement> => {
  const headings = await screen.findAllByRole("button", {
    name: HEADINGS[unit],
  });
  const button = headings[side === "left" ? 0 : 1];

  if (button === undefined) {
    throw new Error(`No ${unit} button over a ${side}-hand month`);
  }

  return button;
};

export const pressHeading = async (unit: Unit, side?: Side) => {
  fireEvent.click(await heading(unit, side));
};

export const openList = async (
  unit: Unit,
  side?: Side
): Promise<HTMLElement> => {
  await pressHeading(unit, side);

  return await screen.findByRole("group", { name: GROUPS[unit] });
};

const choicesIn = async (unit: Unit): Promise<HTMLElement[]> => {
  const choices = within(await openList(unit)).getAllByRole("button");
  await pressHeading(unit);

  return choices;
};

// Every year on offer, read from a list opened and closed again.
export const years = async (): Promise<(string | null)[]> =>
  (await choicesIn("year")).map((choice) => choice.textContent);

// The months of the shown year that can be chosen, read the same way.
export const enabledMonths = async (): Promise<(string | null)[]> =>
  (await choicesIn("month"))
    .filter((choice) => !choice.hasAttribute("disabled"))
    .map((choice) => choice.textContent);

export const choose = async (unit: Unit, name: string, side?: Side) => {
  fireEvent.click(
    within(await openList(unit, side)).getByRole("button", { name })
  );
};

// The weekday headings are hidden from screen readers, as each day names its own.
export const firstWeekday = async (): Promise<string | null | undefined> => {
  const [weekday] = await screen.findAllByRole("columnheader", {
    hidden: true,
  });

  return weekday?.getAttribute("aria-label");
};
