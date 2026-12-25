import { fireEvent, screen, within } from "@testing-library/react";

type Unit = "month" | "year";

const HEADINGS = {
  month: /^Choose the month, /u,
  year: /^Choose the year, /u,
};
const GROUPS = { month: "Months", year: "Years" };

// The button in a calendar's heading that shows, and opens the list of, months or years.
export const heading = async (unit: Unit): Promise<HTMLElement> =>
  await screen.findByRole("button", { name: HEADINGS[unit] });

export const pressHeading = async (unit: Unit) => {
  fireEvent.click(await heading(unit));
};

export const openList = async (unit: Unit): Promise<HTMLElement> => {
  await pressHeading(unit);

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

export const choose = async (unit: Unit, name: string) => {
  fireEvent.click(within(await openList(unit)).getByRole("button", { name }));
};

// The weekday headings are hidden from screen readers, as each day names its own.
export const firstWeekday = async (): Promise<string | null | undefined> =>
  within(await screen.findByRole("grid"))
    .getAllByRole("columnheader", { hidden: true })
    .at(0)
    ?.getAttribute("aria-label");
