import { describe, expect, it } from "vitest";

import { mergeRanges, zonedToInstant } from "../../src/lib/time";

const at = (iso: string): Date => new Date(iso);

describe("mergeRanges", () => {
  it("merges ranges that overlap or touch, earliest first", () => {
    const merged = mergeRanges([
      { startsAt: at("2027-01-11T05:00Z"), endsAt: at("2027-01-11T06:00Z") },
      { startsAt: at("2027-01-11T01:00Z"), endsAt: at("2027-01-11T03:00Z") },
      { startsAt: at("2027-01-11T02:00Z"), endsAt: at("2027-01-11T04:00Z") },
      { startsAt: at("2027-01-11T04:00Z"), endsAt: at("2027-01-11T04:30Z") },
    ]);

    expect(merged).toEqual([
      { startsAt: at("2027-01-11T01:00Z"), endsAt: at("2027-01-11T04:30Z") },
      { startsAt: at("2027-01-11T05:00Z"), endsAt: at("2027-01-11T06:00Z") },
    ]);
  });

  it("keeps a range inside another as the outer one", () => {
    const merged = mergeRanges([
      { startsAt: at("2027-01-11T01:00Z"), endsAt: at("2027-01-11T05:00Z") },
      { startsAt: at("2027-01-11T02:00Z"), endsAt: at("2027-01-11T03:00Z") },
    ]);

    expect(merged).toEqual([
      { startsAt: at("2027-01-11T01:00Z"), endsAt: at("2027-01-11T05:00Z") },
    ]);
  });

  it("returns nothing for nothing", () => {
    expect(mergeRanges([])).toEqual([]);
  });
});

describe("zonedToInstant", () => {
  it("reads a clock time in the zone it was typed in", () => {
    expect(zonedToInstant("2027-01-20T18:00", "Asia/Singapore")).toEqual(
      at("2027-01-20T10:00Z")
    );
  });

  it("uses summer time when the date falls in it", () => {
    expect(zonedToInstant("2027-07-01T09:00", "Europe/London")).toEqual(
      at("2027-07-01T08:00Z")
    );
    expect(zonedToInstant("2027-01-15T09:00", "Europe/London")).toEqual(
      at("2027-01-15T09:00Z")
    );
  });

  it("gets the day the clocks change right", () => {
    expect(zonedToInstant("2027-03-14T12:00", "America/New_York")).toEqual(
      at("2027-03-14T16:00Z")
    );
  });

  it("moves a skipped clock time forward to the next real one", () => {
    expect(zonedToInstant("2027-03-14T02:30", "America/New_York")).toEqual(
      at("2027-03-14T07:30Z")
    );
  });
});
