import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect } from "vitest";

import { click } from "../../click";

export const CLOSES = "Bookings close on";
export const CLEAR = "Clear closing date";
export const LATE_CHANGES =
  "Let guests change their times after bookings close";
export const LATE_CHANGES_HELP =
  "Only guests who have already booked. Nobody new can sign up.";
export const MANUALLY = /^Manually/u;

export const closingDate = () => screen.getByRole("button", { name: CLOSES });

export const queryClear = () => screen.queryByRole("button", { name: CLEAR });

export const queryLateChanges = () =>
  screen.queryByRole("switch", { name: LATE_CHANGES });

export const lateChanges = () =>
  screen.getByRole("switch", { name: LATE_CHANGES });

// The browser's own time input, which has no role to find it by.
export const closingTime = (): HTMLInputElement => {
  const time = screen.getByLabelText("Time");

  if (!(time instanceof HTMLInputElement) || time.type !== "time") {
    throw new Error("The closing time is not a time input");
  }

  return time;
};

export const typeClosingTime = (value: string) => {
  fireEvent.change(closingTime(), { target: { value } });
};

export const isTimeDisabled = (): boolean => closingTime().disabled;

// Clears the date, which leaves the field empty with focus on its date button.
export const clearClosingDate = async () => {
  click(screen.getByRole("button", { name: CLEAR }));
  await waitFor(() => {
    expect(queryClear()).toBeNull();
  });
  await waitFor(() => {
    expect(document.activeElement).toBe(closingDate());
  });
  expect(closingDate().textContent).toBe("Pick a date");
  expect(isTimeDisabled()).toBe(true);
};
