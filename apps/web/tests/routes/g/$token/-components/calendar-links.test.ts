import { describe, expect, it } from "vitest";

import type { CalendarEntry } from "@/routes/g/$token/-components/calendar-links";
import {
  googleCalendarUrl,
  icsFile,
  outlookCalendarUrl,
} from "@/routes/g/$token/-components/calendar-links";

const entry = (overrides: Partial<CalendarEntry> = {}): CalendarEntry => ({
  title: "Robotics Society Recruitment",
  startsAt: new Date("2027-01-09T02:00:00Z"),
  endsAt: new Date("2027-01-09T02:30:00Z"),
  location: "Seminar Room 1",
  details: "Arranged with Block My Cal.",
  ...overrides,
});

describe("calendar links", () => {
  it("fills in Google Calendar's new event page", () => {
    const url = new URL(googleCalendarUrl(entry()));

    expect(url.origin + url.pathname).toBe(
      "https://calendar.google.com/calendar/render"
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      action: "TEMPLATE",
      text: "Robotics Society Recruitment",
      dates: "20270109T020000Z/20270109T023000Z",
      location: "Seminar Room 1",
      details: "Arranged with Block My Cal.",
    });
  });

  it("fills in Outlook's new event page", () => {
    const url = new URL(outlookCalendarUrl(entry()));

    expect(url.origin + url.pathname).toBe(
      "https://outlook.live.com/calendar/0/action/compose"
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      subject: "Robotics Society Recruitment",
      startdt: "2027-01-09T02:00:00.000Z",
      enddt: "2027-01-09T02:30:00.000Z",
      location: "Seminar Room 1",
      body: "Arranged with Block My Cal.",
    });
  });

  it("writes an iCalendar file with the meeting's times", () => {
    const ics = icsFile(entry(), {
      uid: "abc@blockmycal",
      stampedAt: new Date("2027-01-01T00:00:00Z"),
    });

    expect(ics.split("\r\n")).toEqual([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Block My Cal//Guest booking//EN",
      "BEGIN:VEVENT",
      "UID:abc@blockmycal",
      "DTSTAMP:20270101T000000Z",
      "DTSTART:20270109T020000Z",
      "DTEND:20270109T023000Z",
      "SUMMARY:Robotics Society Recruitment",
      "LOCATION:Seminar Room 1",
      "DESCRIPTION:Arranged with Block My Cal.",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ]);
  });

  it("escapes iCalendar text and folds long lines", () => {
    const ics = icsFile(
      entry({ title: `Interviews, round 1; ${"x".repeat(80)}` }),
      {
        uid: "abc@blockmycal",
        stampedAt: new Date("2027-01-01T00:00:00Z"),
      }
    );
    const lines = ics.split("\r\n");

    expect(lines.every((line) => line.length <= 75)).toBe(true);
    expect(ics.replaceAll("\r\n ", "")).toContain(
      `SUMMARY:Interviews\\, round 1\\; ${"x".repeat(80)}`
    );
  });

  it("leaves the location out when there is none", () => {
    const ics = icsFile(entry({ location: null }), {
      uid: "abc@blockmycal",
      stampedAt: new Date("2027-01-01T00:00:00Z"),
    });

    expect(ics).not.toContain("LOCATION");
    expect(
      new URL(googleCalendarUrl(entry({ location: null }))).searchParams.has(
        "location"
      )
    ).toBe(false);
  });
});
