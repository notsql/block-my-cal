import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EventTabs } from "@/routes/_auth/events/$eventId/-components/event-tabs";

import { renderWithRouter } from "../../../../../render-with-router";

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("EventTabs", () => {
  it("links to each part of the event", async () => {
    renderWithRouter(<EventTabs eventId={EVENT_ID} />);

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
});
