import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SetupChecklist } from "@/routes/_auth/events/$eventId/-components/setup-checklist";

import { renderWithRouter } from "../../../../../render-with-router";

const step = (name: string) => {
  const item = screen.getByText(name).closest("li");

  if (item === null) {
    throw new Error(`No step called ${name}`);
  }

  return within(item);
};

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("SetupChecklist", () => {
  it("ticks each step from what the event already has", async () => {
    renderWithRouter(
      <SetupChecklist
        eventId={EVENT_ID}
        hostCount={0}
        teamCount={2}
        unplacedHostCount={0}
      />
    );

    await screen.findByRole("heading", { name: "Get ready to open" });
    step("Add the teams guests choose from").getByText("Done");
    step("Invite your hosts").getByText("To do");
    step("Open for bookings").getByText("To do");
  });

  it("links the steps to where they are done", async () => {
    renderWithRouter(
      <SetupChecklist
        eventId={EVENT_ID}
        hostCount={0}
        teamCount={0}
        unplacedHostCount={0}
      />
    );

    const teams = await screen.findByRole("link", {
      name: "Add the teams guests choose from",
    });

    expect(teams.getAttribute("href")).toBe(`/events/${EVENT_ID}/teams`);
    expect(
      screen
        .getByRole("link", { name: "Invite your hosts" })
        .getAttribute("href")
    ).toBe(`/events/${EVENT_ID}/hosts`);
  });

  it("keeps the hosts step open while a host is on no team", async () => {
    renderWithRouter(
      <SetupChecklist
        eventId={EVENT_ID}
        hostCount={3}
        teamCount={2}
        unplacedHostCount={2}
      />
    );

    await screen.findByText(
      "2 hosts are not on a team yet, so they won't be scheduled."
    );
    step("Invite your hosts").getByText("To do");
  });
});
