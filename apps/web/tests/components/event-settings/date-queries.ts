import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

type DateField = "End date" | "Start date";
type TimeField = "End time" | "Start time";

export const dateButton = (name: DateField) =>
  screen.getByRole("button", { name });

export const isCalendarOpen = (name: DateField): boolean =>
  dateButton(name).getAttribute("aria-expanded") === "true";

// The calendar of this field, once it is the only one open.
export const calendarOf = async (name: DateField): Promise<HTMLElement> =>
  await waitFor(() => {
    expect(isCalendarOpen(name)).toBe(true);

    return screen.getByRole("grid");
  });

export const waitForNoCalendar = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("grid")).toBeNull();
  });
};

export const openCalendar = async (name: DateField): Promise<HTMLElement> => {
  if (!isCalendarOpen(name)) {
    fireEvent.click(dateButton(name));
  }

  return await calendarOf(name);
};

export const dayIn = (calendar: HTMLElement, day: number): HTMLElement => {
  const button = within(calendar)
    .getAllByRole("button")
    .find(({ textContent }) => textContent === String(day));

  if (button === undefined) {
    throw new Error(`No day ${day} in the calendar`);
  }

  return button;
};

export const pickDate = async (name: DateField, day: number) => {
  fireEvent.click(dayIn(await openCalendar(name), day));
};

export const closeWithEscape = async () => {
  fireEvent.keyDown(document.activeElement ?? document.body, {
    code: "Escape",
    key: "Escape",
  });
  await waitForNoCalendar();
};

// The browser's own time input, which has no role to find it by.
export const timeInput = (name: TimeField): HTMLInputElement => {
  const input = screen.getByLabelText(name);

  if (!(input instanceof HTMLInputElement) || input.type !== "time") {
    throw new Error(`${name} is not a time input`);
  }

  return input;
};

export const typeTime = (name: TimeField, value: string) => {
  fireEvent.change(timeInput(name), { target: { value } });
};

export const isInvalid = (control: HTMLElement): boolean =>
  control.getAttribute("aria-invalid") === "true";

export const noEndDate = () =>
  screen.getByRole("checkbox", { name: "No end date" });
