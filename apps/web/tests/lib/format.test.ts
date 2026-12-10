import { describe, expect, it } from "vitest";

import {
  formatDate,
  formatDateRange,
  formatDateTime,
  formatDayHeading,
  formatMeetingTime,
  formatTime,
} from "@/lib/format";

describe("formatDate", () => {
  it("writes an ISO date as DD/MM/YYYY", () => {
    expect(formatDate("2027-01-09")).toBe("09/01/2027");
  });
});

describe("formatDateRange", () => {
  it("joins a start and end date the way Intl does, with thin spaces", () => {
    expect(formatDateRange("2027-01-09", "2027-01-23")).toBe(
      "09/01/2027\u2009–\u200923/01/2027"
    );
  });

  it("shows a one-day event as a single date", () => {
    expect(formatDateRange("2027-01-09", "2027-01-09")).toBe("09/01/2027");
  });

  it("marks an event with no end date as ongoing", () => {
    expect(formatDateRange("2027-01-09", null)).toBe("From 09/01/2027");
  });
});

describe("formatTime", () => {
  it("writes minutes after midnight as 24-hour time", () => {
    expect(formatTime(570)).toBe("09:30");
    expect(formatTime(1050)).toBe("17:30");
  });
});

describe("formatDayHeading", () => {
  it("writes an ISO date as a short weekday and DD/MM", () => {
    expect(formatDayHeading("2027-01-20")).toBe("Wed 20/01");
  });
});

describe("formatDateTime", () => {
  it("writes a moment as DD/MM/YYYY HH:mm in the given zone", () => {
    expect(
      formatDateTime(new Date("2027-01-08T10:05:00Z"), "Asia/Singapore")
    ).toBe("08/01/2027 18:05");
  });
});

describe("formatMeetingTime", () => {
  it("writes a meeting's day and times in the zone given", () => {
    expect(
      formatMeetingTime(
        new Date("2027-01-09T02:00:00Z"),
        new Date("2027-01-09T02:30:00Z"),
        "Asia/Singapore"
      )
    ).toBe("Sat 09/01/2027, 10:00–10:30");
  });
});
