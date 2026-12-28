import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EventList } from "@/routes/_auth/events/-components/event-list";
import type { EventListItem } from "@/routes/_auth/events/-components/event-list-item";

import { renderWithPreferences } from "../../../../render-with-preferences";
import { renderWithRouter } from "../../../../render-with-router";

const event: EventListItem = {
  id: "evt_01jh0000000000000000000000",
  name: "Robotics Society Recruitment",
  publicSlug: "robotics-2027",
  slotMinutes: 30,
  mode: "immediate",
  format: "online",
  access: "open",
  groupCap: 1,
  hostsPerTeam: 1,
  maxTeams: null,
  requireRoom: false,
  timeZone: "Asia/Singapore",
  startsOn: "2027-01-09",
  endsOn: "2027-01-23",
  startTime: null,
  endTime: null,
  bulkDeadline: null,
  autoReassign: false,
  allowLateChanges: false,
  changeScope: "times_and_answers",
  allowedEmails: [],
  verifyEmail: false,
  video: "google_meet",
  videoUrl: null,
  status: "open",
  createdAt: new Date("2026-12-01T00:00:00Z"),
  updatedAt: new Date("2026-12-01T00:00:00Z"),
  role: "organiser",
};

describe("EventList", () => {
  it("links each event to its page", async () => {
    renderWithRouter(<EventList events={[event]} />);

    const link = await screen.findByRole("link", {
      name: "Robotics Society Recruitment",
    });

    expect(link.getAttribute("href")).toBe(`/events/${event.id}`);
  });

  it("shows each event with its role, dates and status", async () => {
    renderWithRouter(<EventList events={[event]} />);

    const row = await screen.findByRole("listitem");

    expect(row.textContent).toContain("Robotics Society Recruitment");
    expect(row.textContent).toContain("Organiser");
    expect(row.textContent).toContain("09/01/2027\u2009–\u200923/01/2027");
    expect(row.textContent).toContain("Taking bookings");
    expect(row.textContent).toContain("30-min interviews");
  });

  it.each([
    { dateFormat: "mdy", dates: "01/09/2027\u2009–\u200901/23/2027" },
    { dateFormat: "ymd", dates: "2027-01-09\u2009–\u20092027-01-23" },
  ] as const)(
    "shows the dates as $dates to somebody who chose $dateFormat",
    async ({ dateFormat, dates }) => {
      renderWithPreferences(<EventList events={[event]} />, { dateFormat });

      const row = await screen.findByRole("listitem");

      expect(row.textContent).toContain(dates);
    }
  );

  it("invites a first event when there are none", async () => {
    renderWithRouter(<EventList events={[]} />);

    await screen.findByRole("heading", { name: "No events yet" });
    screen.getByRole("link", { name: "Create an event" });
  });
});
