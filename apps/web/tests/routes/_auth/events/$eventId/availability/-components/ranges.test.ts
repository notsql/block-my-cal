import { describe, expect, it } from "vitest";

import {
  addRange,
  isCovered,
  removeRange,
  sameRanges,
} from "@/routes/_auth/events/$eventId/availability/-components/ranges";

const at = (time: string) => new Date(`2027-01-20T${time}:00Z`);
const range = (from: string, to: string) => ({
  startsAt: at(from),
  endsAt: at(to),
});

describe("addRange", () => {
  it("joins a range that touches another into one", () => {
    expect(
      addRange([range("09:00", "10:00")], range("10:00", "11:00"))
    ).toEqual([range("09:00", "11:00")]);
  });

  it("keeps ranges apart in time order", () => {
    expect(
      addRange([range("13:00", "14:00")], range("09:00", "10:00"))
    ).toEqual([range("09:00", "10:00"), range("13:00", "14:00")]);
  });
});

describe("removeRange", () => {
  it("cuts a hole out of the middle of a range", () => {
    expect(
      removeRange([range("09:00", "12:00")], range("10:00", "11:00"))
    ).toEqual([range("09:00", "10:00"), range("11:00", "12:00")]);
  });

  it("drops a range it covers whole", () => {
    expect(
      removeRange(
        [range("09:00", "10:00"), range("13:00", "14:00")],
        range("08:00", "11:00")
      )
    ).toEqual([range("13:00", "14:00")]);
  });
});

describe("isCovered", () => {
  it("is true only when one range holds the whole span", () => {
    const blocks = [range("09:00", "10:00"), range("10:30", "12:00")];

    expect(isCovered(blocks, range("10:30", "11:00"))).toBe(true);
    expect(isCovered(blocks, range("09:30", "10:30"))).toBe(false);
  });
});

describe("sameRanges", () => {
  it("compares the time covered, however it was split", () => {
    expect(
      sameRanges(
        [range("09:00", "10:00"), range("10:00", "11:00")],
        [range("09:00", "11:00")]
      )
    ).toBe(true);
    expect(sameRanges([range("09:00", "10:00")], [])).toBe(false);
  });
});
