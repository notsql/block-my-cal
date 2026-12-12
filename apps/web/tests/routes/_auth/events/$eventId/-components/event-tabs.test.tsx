import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EventTabs } from "@/routes/_auth/events/$eventId/-components/event-tabs";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("EventTabs", () => {
  it("splits the event into its schedule, availability and settings", async () => {
    renderWithRouter(<EventTabs event={eventFixture()} />);

    await screen.findByRole("tab", { name: "Schedule" });
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Schedule",
      "Availability",
      "Settings",
    ]);
    expect(
      screen.getByRole("tab", { name: "Schedule" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}`);
    expect(
      screen.getByRole("tab", { name: "Availability" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/availability`);
    expect(
      screen.getByRole("tab", { name: "Settings" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings`);
  });

  it("keeps settings selected on its teams and rooms pages", async () => {
    renderWithRouter(
      <EventTabs event={eventFixture()} />,
      `/events/${EVENT_ID}/settings/teams`
    );

    const settings = await screen.findByRole("tab", { name: "Settings" });

    expect(settings.getAttribute("aria-selected")).toBe("true");
  });
});
