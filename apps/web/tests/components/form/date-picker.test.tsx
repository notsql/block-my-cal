import { fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DatePicker } from "@/components/form/date-picker";

import { choose, enabledMonths, years } from "../../calendar-lists";
import { renderWithPreferences } from "../../render-with-preferences";

const MONTHS_IN_YEAR = 12;
const APRIL_9 = /April 9th, 2029/u;

const yearsBetween = (first: number, last: number): string[] =>
  Array.from({ length: last - first + 1 }, (_, index) => String(first + index));

const onChange = vi.fn();

const openPicker = async ({
  from,
  value = "",
}: {
  from?: string;
  value?: string;
} = {}) => {
  renderWithPreferences(
    <DatePicker from={from} id="day" onChange={onChange} value={value} />,
    {}
  );
  fireEvent.click(await screen.findByRole("button"));
  await screen.findByRole("grid");
};

describe("DatePicker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 5, 15, 9, 0));
    onChange.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("offers every month, and the years up to ten on", async () => {
    await openPicker();

    expect(await enabledMonths()).toHaveLength(MONTHS_IN_YEAR);
    expect(await years()).toEqual(yearsBetween(2027, 2037));
  });

  it("jumps to the month and year chosen, then picks a day in it", async () => {
    await openPicker();

    await choose("year", "2029");
    await choose("month", "April");
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: APRIL_9 }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith("2029-04-09");
  });

  it.each([
    { value: "2024-08-20", expected: yearsBetween(2024, 2037) },
    { value: "2040-02-03", expected: yearsBetween(2027, 2040) },
  ])(
    "stretches the years to a chosen date of $value",
    async ({ expected, value }) => {
      await openPicker({ value });

      expect(await years()).toEqual(expected);
    }
  );

  it("disables the months before from", async () => {
    await openPicker({ from: "2027-06-10" });

    expect(await enabledMonths()).toEqual([
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ]);
    expect(await years()).toEqual(yearsBetween(2027, 2037));
  });
});
