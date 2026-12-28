import { describe, expect, it } from "vitest";

import {
  cellMinutes,
  pageDays,
  rowStarts,
} from "@/components/timetable/grid-geometry";

describe("cellMinutes", () => {
  it("makes one cell per interview slot", () => {
    expect(cellMinutes(30)).toBe(30);
    expect(cellMinutes(45)).toBe(45);
  });

  it("groups short slots so a cell spans at least 15 minutes", () => {
    expect(cellMinutes(5)).toBe(15);
    expect(cellMinutes(10)).toBe(20);
  });
});

describe("rowStarts", () => {
  it("covers 08:00 to 20:00 by default", () => {
    const starts = rowStarts(60, false);

    expect(starts[0]).toBe(480);
    expect(starts.at(-1)).toBe(1140);
  });

  it("covers the whole day when asked, never crossing midnight", () => {
    const starts = rowStarts(45, true);

    expect(starts[0]).toBe(0);
    expect(starts.at(-1)).toBe(1395);
  });

  it("keeps the slot grid lined up from midnight", () => {
    expect(rowStarts(45, false).slice(0, 2)).toEqual([495, 540]);
  });

  it.each([
    {
      which: "both hours",
      cell: 60,
      hours: { startTime: "09:00", endTime: "18:00", slotMinutes: 60 },
      first: 540,
      last: 1020,
    },
    {
      which: "a start alone, ending at 20:00",
      cell: 60,
      hours: { startTime: "10:00", endTime: null, slotMinutes: 60 },
      first: 600,
      last: 1140,
    },
    {
      which: "an end alone, starting at 08:00",
      cell: 60,
      hours: { startTime: null, endTime: "18:00", slotMinutes: 60 },
      first: 480,
      last: 1020,
    },
    {
      // The 09:00 and 17:40 rows each hold one whole interview: 09:10 and 17:40.
      which: "rows partly inside that hold a whole short interview",
      cell: 20,
      hours: { startTime: "09:10", endTime: "17:50", slotMinutes: 10 },
      first: 540,
      last: 1060,
    },
  ])("follows $which", ({ cell, first, hours, last }) => {
    const starts = rowStarts(cell, false, hours);

    expect([starts[0], starts.at(-1)]).toEqual([first, last]);
    expect(starts).toHaveLength((last - first) / cell + 1);
  });

  it.each([
    { startTime: "09:15", endTime: "10:00", slotMinutes: 60 },
    // Already past the 20:00 an empty end falls back to.
    { startTime: "21:00", endTime: null, slotMinutes: 60 },
  ])("covers the whole day when no interview fits: %o", (hours) => {
    expect(rowStarts(60, false, hours)).toEqual(rowStarts(60, true));
  });
});

describe("pageDays", () => {
  it("cuts the event's dates into pages", () => {
    expect(pageDays("2027-01-30", "2027-02-02", 0, 3)).toEqual([
      "2027-01-30",
      "2027-01-31",
      "2027-02-01",
    ]);
    expect(pageDays("2027-01-30", "2027-02-02", 1, 3)).toEqual(["2027-02-02"]);
  });

  it("keeps going for an event with no end date", () => {
    expect(pageDays("2027-01-30", null, 2, 7)).toHaveLength(7);
  });
});
