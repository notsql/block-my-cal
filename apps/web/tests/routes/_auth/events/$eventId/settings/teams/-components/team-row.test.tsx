import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TeamRow } from "@/routes/_auth/events/$eventId/settings/teams/-components/team-row";

import { renderWithRouter } from "../../../../../../../render-with-router";
import { calls, resetCalls } from "../../../-components/people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../-components/people-orpc-mock")).orpcMock
);

const team = {
  eventId: "evt_01jh0000000000000000000000",
  id: "team_01jh0000000000000000000000",
  name: "Mechanical",
};

describe("TeamRow", () => {
  beforeEach(resetCalls);

  it("renames the team", async () => {
    renderWithRouter(
      <ul>
        <TeamRow index={0} team={team} />
      </ul>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Rename Mechanical" })
    );
    const name = screen.getByLabelText("Team name");
    expect(name).toHaveProperty("value", "Mechanical");
    fireEvent.change(name, { target: { value: "Mechanical Systems" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(calls.updateTeam).toHaveBeenCalled();
    });
    expect(calls.updateTeam.mock.calls[0]?.[0]).toEqual({
      eventId: team.eventId,
      teamId: team.id,
      name: "Mechanical Systems",
    });
  });

  it("deletes the team only after confirming", async () => {
    renderWithRouter(
      <ul>
        <TeamRow index={0} team={team} />
      </ul>
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Mechanical" })
    );
    await screen.findByRole("alertdialog");
    expect(calls.deleteTeam).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete team" }));

    await waitFor(() => {
      expect(calls.deleteTeam).toHaveBeenCalled();
    });
    expect(calls.deleteTeam.mock.calls[0]?.[0]).toEqual({
      eventId: team.eventId,
      teamId: team.id,
    });
  });
});
