import type { Preferences } from "@bmc/models/user";
import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { createFormat } from "@/lib/format";

const formatWith = (preferences: Partial<Preferences> = {}) =>
  createFormat({ ...DEFAULT_PREFERENCES, ...preferences });

const ZONE = "Asia/Singapore";
const EVENING = new Date("2027-01-08T10:05:00Z");
const MEETING = [
  new Date("2027-01-09T02:00:00Z"),
  new Date("2027-01-09T02:30:00Z"),
] as const;

describe.each([
  {
    dateFormat: "dmy",
    date: "09/01/2027",
    range: "09/01/2027\u2009–\u200912/01/2027",
    acrossYears: "30/12/2026\u2009–\u200902/01/2027",
    openRange: "From 09/01/2027",
    heading: "Wed 20/01",
    dateTime: "08/01/2027 18:05",
    meeting: "Sat 09/01/2027, 10:00–10:30",
  },
  {
    dateFormat: "mdy",
    date: "01/09/2027",
    range: "01/09/2027\u2009–\u200901/12/2027",
    acrossYears: "12/30/2026\u2009–\u200901/02/2027",
    openRange: "From 01/09/2027",
    heading: "Wed 01/20",
    dateTime: "01/08/2027 18:05",
    meeting: "Sat 01/09/2027, 10:00–10:30",
  },
  {
    dateFormat: "ymd",
    date: "2027-01-09",
    range: "2027-01-09\u2009–\u20092027-01-12",
    acrossYears: "2026-12-30\u2009–\u20092027-01-02",
    openRange: "From 2027-01-09",
    heading: "Wed 01-20",
    dateTime: "2027-01-08 18:05",
    meeting: "Sat 2027-01-09, 10:00–10:30",
  },
] as const)("dates as $dateFormat", ({ dateFormat, ...expected }) => {
  const format = formatWith({ dateFormat });

  it("writes a date", () => {
    expect(format.formatDate("2027-01-09")).toBe(expected.date);
  });

  it("writes a range in full, with thin spaces around the dash", () => {
    expect(format.formatDateRange("2027-01-09", "2027-01-12")).toBe(
      expected.range
    );
    expect(format.formatDateRange("2026-12-30", "2027-01-02")).toBe(
      expected.acrossYears
    );
  });

  it("writes a range within one day as that date", () => {
    expect(format.formatDateRange("2027-01-09", "2027-01-09")).toBe(
      expected.date
    );
  });

  it("writes a range with no end as ongoing", () => {
    expect(format.formatDateRange("2027-01-09", null)).toBe(expected.openRange);
  });

  it("writes a day heading", () => {
    expect(format.formatDayHeading("2027-01-20")).toBe(expected.heading);
  });

  it("writes a moment and a meeting in the given zone", () => {
    expect(format.formatDateTime(EVENING, ZONE)).toBe(expected.dateTime);
    expect(format.formatMeetingTime(...MEETING, ZONE)).toBe(expected.meeting);
  });
});

describe("times", () => {
  it.each([
    { minutes: 0, day: "00:00", half: "12:00 am" },
    { minutes: 30, day: "00:30", half: "12:30 am" },
    { minutes: 570, day: "09:30", half: "9:30 am" },
    { minutes: 719, day: "11:59", half: "11:59 am" },
    { minutes: 720, day: "12:00", half: "12:00 pm" },
    { minutes: 780, day: "13:00", half: "1:00 pm" },
    { minutes: 1085, day: "18:05", half: "6:05 pm" },
    // Where a slot that ends at midnight stops.
    { minutes: 1440, day: "00:00", half: "12:00 am" },
  ])("writes $minutes minutes as $day or $half", ({ day, half, minutes }) => {
    expect(formatWith().formatTime(minutes)).toBe(day);
    expect(formatWith({ timeFormat: "12h" }).formatTime(minutes)).toBe(half);
  });

  it("are 12-hour in a date and time, and at both ends of a meeting", () => {
    const format = formatWith({ timeFormat: "12h" });

    expect(format.formatDateTime(EVENING, ZONE)).toBe("08/01/2027 6:05 pm");
    expect(format.formatMeetingTime(...MEETING, ZONE)).toBe(
      "Sat 09/01/2027, 10:00 am–10:30 am"
    );
    expect(
      format.formatMeetingTime(
        new Date("2027-01-09T03:45:00Z"),
        new Date("2027-01-09T04:15:00Z"),
        ZONE
      )
    ).toBe("Sat 09/01/2027, 11:45 am–12:15 pm");
  });
});

describe("weekStartsOn", () => {
  it.each([
    { weekStart: "monday", expected: 1 },
    { weekStart: "sunday", expected: 0 },
  ] as const)("is $expected for $weekStart", ({ expected, weekStart }) => {
    expect(formatWith({ weekStart }).weekStartsOn).toBe(expected);
  });
});
