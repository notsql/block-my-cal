import { render, screen } from "@testing-library/react";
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
