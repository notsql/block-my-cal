import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TeamsSection } from "@/routes/_auth/events/$eventId/settings/teams/-components/teams-section";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { stubPhone } from "../../../../../../../stub-phone";
import { calls, resetCalls } from "../../../-components/people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../-components/people-orpc-mock")).orpcMock
);

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("TeamsSection", () => {
  beforeEach(resetCalls);

  it("says there are no teams yet", async () => {
    renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

    await screen.findByText("No teams yet.");
  });

  it("adds a team from a dialog, not an inline form", async () => {
    renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

    expect(screen.queryByLabelText("Team name")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Add team" }));

    const dialog = await screen.findByRole("dialog", { name: "Add a team" });
    fireEvent.change(within(dialog).getByLabelText("Team name"), {
      target: { value: "Mechanical" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add team" }));

    await waitFor(() => {
      expect(calls.createTeam).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("has no way back to settings beside the side nav", async () => {
    renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

    await screen.findByText("No teams yet.");
    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
  });

  describe("on a phone", () => {
    beforeEach(stubPhone);

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("leads back to the settings list", async () => {
      renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

      const back = await screen.findByRole("link", { name: "Settings" });

      expect(back.getAttribute("href")).toBe(`/events/${EVENT_ID}/settings`);
    });
  });
});
