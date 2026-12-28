import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

type DateField = "End date" | "Start date";
type TimeField = "End time" | "Start time";

export const dateButton = (name: DateField) =>
  screen.getByRole("button", { name });

export const isCalendarOpen = (name: DateField): boolean =>
  dateButton(name).getAttribute("aria-expanded") === "true";

// The months on show in this field's calendar, once it is the only one open.
export const monthsOf = async (name: DateField): Promise<HTMLElement[]> =>
  await waitFor(() => {
    expect(isCalendarOpen(name)).toBe(true);

    return within(screen.getByRole("dialog")).getAllByRole("grid");
  });

// The first, or only, month on show in this field's calendar.
export const calendarOf = async (name: DateField): Promise<HTMLElement> => {
  const [month] = await monthsOf(name);

  if (month === undefined) {
    throw new Error(`No month in the calendar of ${name}`);
  }

  return month;
};

export const waitForNoCalendar = async () => {
  await waitFor(() => {
    expect(screen.queryAllByRole("grid")).toHaveLength(0);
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

// The start and then the end, both in the one calendar that Start date opens.
export const pickDates = async (start: number, end: number) => {
  await pickDate("Start date", start);
  fireEvent.click(dayIn(await calendarOf("Start date"), end));
  await waitForNoCalendar();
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
