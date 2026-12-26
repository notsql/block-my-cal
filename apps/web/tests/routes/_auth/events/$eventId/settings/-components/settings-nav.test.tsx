import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SettingsNav } from "@/routes/_auth/events/$eventId/settings/-components/settings-nav";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("SettingsNav", () => {
  it("links to general, interviews, booking, teams, rooms and connectors", async () => {
    renderWithRouter(
      <SettingsNav event={eventFixture({ format: "in_person" })} />
    );

    const nav = await screen.findByRole("navigation", { name: "Settings" });

    expect(nav.textContent).toBe(
      "GeneralInterviewsBookingTeamsRoomsConnectors"
    );
    expect(
      screen.getByRole("link", { name: "General" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings`);
    expect(
      screen.getByRole("link", { name: "Interviews" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings/interviews`);
    expect(
      screen.getByRole("link", { name: "Booking" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings/booking`);
    expect(
      screen.getByRole("link", { name: "Teams" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings/teams`);
    expect(
      screen.getByRole("link", { name: "Rooms" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings/rooms`);
    expect(
      screen.getByRole("link", { name: "Connectors" }).getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/settings/connectors`);
  });

  it("shows a host interviews and booking, but not rooms or connectors", async () => {
    renderWithRouter(
      <SettingsNav
        event={eventFixture({ format: "in_person", role: "host" })}
      />
    );

    const nav = await screen.findByRole("navigation", { name: "Settings" });

    expect(nav.textContent).toBe("GeneralInterviewsBookingTeams");
  });

  it.each(["Interviews", "Booking"])(
    "marks %s, and only it, while you are on its page",
    async (name) => {
      renderWithRouter(
        <SettingsNav event={eventFixture()} />,
        `/events/${EVENT_ID}/settings/${name.toLowerCase()}`
      );

      await screen.findByRole("link", { name });

      expect(
        screen
          .getAllByRole("link")
          .filter((link) => link.getAttribute("aria-current") === "page")
          .map((link) => link.textContent)
      ).toEqual([name]);
    }
  );

  it("hides connectors from a host", async () => {
    renderWithRouter(<SettingsNav event={eventFixture({ role: "host" })} />);

    await screen.findByRole("link", { name: "Teams" });
    expect(screen.queryByRole("link", { name: "Connectors" })).toBeNull();
  });

  it("marks the page you are on", async () => {
    renderWithRouter(
      <SettingsNav event={eventFixture()} />,
      `/events/${EVENT_ID}/settings/teams`
    );

    const teams = await screen.findByRole("link", { name: "Teams" });

    expect(teams.getAttribute("aria-current")).toBe("page");
    expect(
      screen.getByRole("link", { name: "General" }).getAttribute("aria-current")
    ).toBeNull();
  });

  it.each([
    ["an online event", eventFixture({ format: "online" })],
    ["a host", eventFixture({ format: "hybrid", role: "host" })],
  ])("hides rooms from %s", async (_case, event) => {
    renderWithRouter(<SettingsNav event={event} />);

    await screen.findByRole("link", { name: "Teams" });
    expect(screen.queryByRole("link", { name: "Rooms" })).toBeNull();
  });
});
