import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EventTabs } from "@/routes/_auth/events/$eventId/-components/event-tabs";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("EventTabs", () => {
  it("links to each part of the event", async () => {
    renderWithRouter(<EventTabs event={eventFixture({ format: "online" })} />);

    const teams = await screen.findByRole("tab", { name: "Teams" });

    expect(teams.getAttribute("href")).toBe(`/events/${EVENT_ID}/teams`);
    expect(
      screen.getByRole("tab", { name: "Hosts" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/hosts`);
    expect(
      screen.getByRole("tab", { name: "Availability" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/availability`);
    expect(
      screen.getByRole("tab", { name: "Settings" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings`);
  });

  it("puts guests straight after the overview", async () => {
    renderWithRouter(
      <EventTabs event={eventFixture({ format: "in_person" })} />
    );

    await screen.findByRole("tab", { name: "Guests" });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Overview",
      "Guests",
      "Meetings",
      "Teams",
      "Hosts",
      "Availability",
      "Rooms",
      "Settings",
    ]);
    expect(
      screen.getByRole("tab", { name: "Guests" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/guests`);
  });

  it("shows hosts their meetings", async () => {
    renderWithRouter(<EventTabs event={eventFixture({ role: "host" })} />);

    const meetings = await screen.findByRole("tab", { name: "Meetings" });

    expect(meetings.getAttribute("href")).toBe(`/events/${EVENT_ID}/meetings`);
  });

  it("offers rooms to organisers of events that meet in person", async () => {
    renderWithRouter(
      <EventTabs event={eventFixture({ format: "in_person" })} />
    );

    const rooms = await screen.findByRole("tab", { name: "Rooms" });

    expect(rooms.getAttribute("href")).toBe(`/events/${EVENT_ID}/rooms`);
  });

  it.each([
    ["an online event", eventFixture({ format: "online" })],
    ["a host", eventFixture({ format: "hybrid", role: "host" })],
  ])("hides rooms from %s", async (_case, event) => {
    renderWithRouter(<EventTabs event={event} />);

    await screen.findByRole("tab", { name: "Teams" });
    expect(screen.queryByRole("tab", { name: "Rooms" })).toBeNull();
  });
});
