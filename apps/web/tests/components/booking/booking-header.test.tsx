import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";

import { BookingHeader } from "@/components/booking/booking-header";

import { publicEventFixture } from "./public-event-fixture";

const EVENT = publicEventFixture();

it("names the event in the page's h1, or in a paragraph that looks the same", () => {
  const { unmount } = render(<BookingHeader event={EVENT} />);
  const heading = screen.getByRole("heading", { level: 1, name: EVENT.name });
  const headingClasses = heading.className;
  unmount();

  render(<BookingHeader event={EVENT} titleAs="p" />);
  const title = screen.getByText(EVENT.name);

  expect(screen.queryByRole("heading")).toBeNull();
  expect(title.tagName).toBe("P");
  expect(title.className).toBe(headingClasses);
});

it.each([
  ["one that books at once", {}, []],
  [
    "one that books at once, with a deadline",
    { bulkDeadline: new Date("2027-01-20T10:00:00Z") },
    ["Choices close 20/01/2027 18:00"],
  ],
  [
    "a bulk one with a deadline",
    { bulkDeadline: new Date("2027-01-20T10:00:00Z"), mode: "bulk" },
    ["Choices close 20/01/2027 18:00"],
  ],
  ["a bulk one without a deadline", { mode: "bulk" }, []],
] as const)(
  "lists the event's facts, each with an icon only seen (%s)",
  (_case, overrides, deadline) => {
    render(<BookingHeader event={publicEventFixture(overrides)} />);

    const items = within(
      screen.getByRole("list", { name: "Event details" })
    ).getAllByRole("listitem");
    expect(items.map(({ textContent }) => textContent)).toEqual([
      "09/01/2027\u2009–\u200923/01/2027",
      "30 minutes",
      "Online",
      "Singapore Time",
      ...deadline,
    ]);
    for (const item of items) {
      expect(
        item.querySelector("svg")?.closest("[aria-hidden=true]")
      ).toBeTruthy();
      expect(within(item).queryByRole("button")).toBeNull();
    }
  }
);

it.each([
  ["in_person", "In person"],
  ["hybrid", "Online and in person"],
] as const)("names the format (%s)", (format, label) => {
  render(<BookingHeader event={publicEventFixture({ format })} />);

  const list = screen.getByRole("list", { name: "Event details" });
  expect(within(list).getAllByRole("listitem")[2]?.textContent).toBe(label);
});
