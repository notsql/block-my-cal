import { describe, expect, it } from "vitest";

import { toZonedClockTime } from "@/lib/zoned-clock-time";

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
