import { describe, expect, it } from "vitest";

import {
  cellMinutes,
  pageDays,
  rowStarts,
} from "@/routes/_auth/events/$eventId/availability/-components/grid-geometry";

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
