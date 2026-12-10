import { screen, within } from "@testing-library/react";
import { describe, it } from "vitest";

import { SetupChecklist } from "@/routes/_auth/events/$eventId/-components/setup-checklist";

import { renderWithRouter } from "../../../../../render-with-router";

const step = (name: string) => {
  const item = screen.getByText(name).closest("li");

  if (item === null) {
    throw new Error(`No step called ${name}`);
  }

  return within(item);
};

describe("SetupChecklist", () => {
  it("ticks each step from what the event already has", async () => {
    renderWithRouter(<SetupChecklist hostCount={0} teamCount={2} />);

    await screen.findByRole("heading", { name: "Get ready to open" });
    step("Add the teams guests choose from").getByText("Done");
    step("Invite your hosts").getByText("To do");
    step("Open for bookings").getByText("To do");
  });
});
