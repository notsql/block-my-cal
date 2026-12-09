import { describe, expect, it } from "vitest";

import { mergeRanges } from "../../src/lib/time";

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
