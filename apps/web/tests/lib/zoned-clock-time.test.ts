import { describe, expect, it } from "vitest";

import { fromZonedClockTime, toZonedClockTime } from "@/lib/zoned-clock-time";

describe("toZonedClockTime", () => {
  it.each([
    ["2027-01-08T10:00:00Z", "Asia/Singapore", "2027-01-08T18:00"],
    ["2027-07-01T16:30:00Z", "Europe/London", "2027-07-01T17:30"],
    ["2027-01-01T16:30:00Z", "Europe/London", "2027-01-01T16:30"],
    ["2027-01-02T03:15:00Z", "America/New_York", "2027-01-01T22:15"],
    ["2027-01-01T16:00:00Z", "Asia/Singapore", "2027-01-02T00:00"],
  ])("shows %s in %s as %s", (instant, timeZone, expected) => {
    expect(toZonedClockTime(new Date(instant), timeZone)).toBe(expected);
  });
});

describe("fromZonedClockTime", () => {
  it.each([
    ["2027-01-20", 540, "Asia/Singapore", "2027-01-20T01:00:00.000Z"],
    ["2027-01-20", 1440, "Asia/Singapore", "2027-01-20T16:00:00.000Z"],
    ["2027-07-01", 1050, "Europe/London", "2027-07-01T16:30:00.000Z"],
    ["2027-01-01", 1335, "America/New_York", "2027-01-02T03:15:00.000Z"],
  ])("reads %s at minute %i in %s as %s", (date, minutes, timeZone, iso) => {
    expect(fromZonedClockTime(date, minutes, timeZone).toISOString()).toBe(iso);
  });

  it("moves a time skipped by the clocks going forward to the next real one", () => {
    expect(
      fromZonedClockTime("2027-03-28", 90, "Europe/London").toISOString()
    ).toBe("2027-03-28T01:30:00.000Z");
  });

  it("takes the first of a time repeated by the clocks going back", () => {
    expect(
      fromZonedClockTime("2027-10-31", 90, "Europe/London").toISOString()
    ).toBe("2027-10-31T00:30:00.000Z");
  });
});
