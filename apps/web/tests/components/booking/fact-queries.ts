import { screen, within } from "@testing-library/react";

export const DATES = "09/01/2027\u2009–\u200923/01/2027";

export const EVENT_DETAILS = "Event details";
export const YOUR_MEETING = "Your meeting";

export const queryFacts = (name: string): HTMLElement | null =>
  screen.queryByRole("list", { name });

export const factItems = (name: string): HTMLElement[] =>
  within(screen.getByRole("list", { name })).getAllByRole("listitem");

export const factTexts = (name: string) =>
  factItems(name).map(({ textContent }) => textContent);
