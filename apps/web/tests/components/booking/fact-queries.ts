import { screen, within } from "@testing-library/react";

export const EVENT_DETAILS = "Event details";
export const YOUR_MEETING = "Your meeting";

export const queryFacts = (name: string): HTMLElement | null =>
  screen.queryByRole("list", { name });

export const factTexts = (name: string) =>
  within(screen.getByRole("list", { name }))
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);
