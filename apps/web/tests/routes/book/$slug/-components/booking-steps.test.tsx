import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BookingSteps } from "@/routes/book/$slug/-components/booking-steps";

import { visibleText } from "../../../../visible-text";

const SEVEN = [
  "Details",
  "About you",
  "Experience",
  "Logistics",
  "Anything else",
  "Who",
  "Times",
];
const COUNT = /^Step \d+ of \d+/u;

const stepItems = () =>
  within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");

const spokenLabel = (item: HTMLElement) =>
  item.getAttribute("aria-label") ?? item.textContent;

describe("BookingSteps", () => {
  it("shows every label for up to four steps", () => {
    render(<BookingSteps current={1} labels={SEVEN.slice(0, 4)} />);

    expect(stepItems().map(visibleText)).toEqual(SEVEN.slice(0, 4));
    expect(screen.queryByText(COUNT)).toBeNull();
  });

  it.each([
    [5, 0, "Step 1 of 5: Details"],
    [7, 2, "Step 3 of 7: Experience"],
  ])("names only the current one of %i steps", (count, current, text) => {
    const labels = SEVEN.slice(0, count);
    render(<BookingSteps current={current} labels={labels} />);

    screen.getByText(text);
    const items = stepItems();
    expect(items.map(visibleText)).toEqual(labels.map(() => ""));
    expect(items.map(spokenLabel)).toEqual(labels);
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual(
      labels.map((_label, index) => (index === current ? "step" : null))
    );
  });
});
