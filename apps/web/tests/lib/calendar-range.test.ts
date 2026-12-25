import { describe, expect, it } from "vitest";

import { calendarRange } from "@/lib/calendar-range";

const now = new Date(2027, 5, 15, 9, 30);

const JANUARY = 0;
const JUNE = 5;
const DECEMBER = 11;

describe("calendarRange", () => {
  it.each([
    { name: "no date chosen", value: undefined },
    { name: "an empty date", value: "" },
    { name: "a date this year", value: "2027-03-20" },
    { name: "a date within ten years", value: "2031-03-20" },
    { name: "a date in the last year", value: "2037-12-31" },
  ])(
    "runs from this January to December ten years on with $name",
    ({ value }) => {
      expect(calendarRange({ now, value })).toEqual({
        startMonth: new Date(2027, JANUARY, 1),
        endMonth: new Date(2037, DECEMBER, 1),
      });
    }
  );

  it("starts in January of an earlier chosen year", () => {
    expect(calendarRange({ now, value: "2024-08-20" })).toEqual({
      startMonth: new Date(2024, JANUARY, 1),
      endMonth: new Date(2037, DECEMBER, 1),
    });
  });

  it("ends in December of a later chosen year", () => {
    expect(calendarRange({ now, value: "2040-02-03" })).toEqual({
      startMonth: new Date(2027, JANUARY, 1),
      endMonth: new Date(2040, DECEMBER, 1),
    });
  });

  it.each([undefined, "", "2027-06-30", "2028-02-03"])(
    "starts in the month of from when the chosen date is %j",
    (value) => {
      expect(calendarRange({ from: "2027-06-10", now, value })).toEqual({
        startMonth: new Date(2027, JUNE, 1),
        endMonth: new Date(2037, DECEMBER, 1),
      });
    }
  );

  it("reaches back past from to an earlier chosen date", () => {
    expect(
      calendarRange({ from: "2027-06-10", now, value: "2026-01-20" })
    ).toEqual({
      startMonth: new Date(2026, JANUARY, 1),
      endMonth: new Date(2037, DECEMBER, 1),
    });
  });

  it("counts an empty from as none", () => {
    expect(calendarRange({ from: "", now })).toEqual({
      startMonth: new Date(2027, JANUARY, 1),
      endMonth: new Date(2037, DECEMBER, 1),
    });
  });
});
