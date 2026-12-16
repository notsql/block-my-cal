import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AddTeamForm } from "@/routes/_auth/events/$eventId/settings/teams/-components/add-team-form";

import { cachedList, neverSettles } from "../../../../../../../cached-list";
import { renderWithRouter } from "../../../../../../../render-with-router";
import { calls, resetCalls } from "../../../-components/people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../-components/people-orpc-mock")).orpcMock
);

const EVENT_ID = "evt_01jh0000000000000000000000";

describe("AddTeamForm", () => {
  beforeEach(resetCalls);

  it("adds a team and clears the name", async () => {
    renderWithRouter(<AddTeamForm eventId={EVENT_ID} />);

    const name = await screen.findByLabelText("Team name");
    fireEvent.change(name, { target: { value: "Mechanical" } });
    fireEvent.click(screen.getByRole("button", { name: "Add team" }));

    await waitFor(() => {
      expect(calls.createTeam).toHaveBeenCalled();
    });
    expect(calls.createTeam.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      name: "Mechanical",
    });
    await waitFor(() => {
      expect(name).toHaveProperty("value", "");
    });
  });

  it("lists the team before the server answers", async () => {
    calls.createTeam.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["team", "list"], []);
    renderWithRouter(<AddTeamForm eventId={EVENT_ID} />, "/", queryClient);

    fireEvent.change(await screen.findByLabelText("Team name"), {
      target: { value: "Mechanical" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add team" }));

    await waitFor(() => {
      expect(list()).toMatchObject([{ eventId: EVENT_ID, name: "Mechanical" }]);
    });
  });

  it("asks for a name first", async () => {
    renderWithRouter(<AddTeamForm eventId={EVENT_ID} />);

    fireEvent.click(await screen.findByRole("button", { name: "Add team" }));

    await screen.findByText("Give the team a name");
    expect(calls.createTeam).not.toHaveBeenCalled();
  });

  it("shows why the server refused", async () => {
    calls.createTeam.mockRejectedValue(
      new Error("[team] This event already has a team with that name")
    );
    renderWithRouter(<AddTeamForm eventId={EVENT_ID} />);

    fireEvent.change(await screen.findByLabelText("Team name"), {
      target: { value: "Mechanical" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add team" }));

    await screen.findByText("This event already has a team with that name");
  });
});
