import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TeamRow } from "@/routes/_auth/events/$eventId/settings/teams/-components/team-row";

import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../../../cached-list";
import { renderWithRouter } from "../../../../../../../render-with-router";
import { stubPhone } from "../../../../../../../stub-phone";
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

  it("shows the new name before the server answers", async () => {
    calls.updateTeam.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["team", "list"], [team]);
    renderWithRouter(
      <ul>
        <TeamRow index={0} team={team} />
      </ul>,
      "/",
      queryClient
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Rename Mechanical" })
    );
    fireEvent.change(screen.getByLabelText("Team name"), {
      target: { value: "Mechanical Systems" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(list()).toEqual([{ ...team, name: "Mechanical Systems" }]);
    });
  });

  it("drops the team at once, and brings it back if the delete fails", async () => {
    const server = refusedLater();
    calls.deleteTeam.mockImplementation(server.call);
    const { list, queryClient } = cachedList(["team", "list"], [team]);
    renderWithRouter(
      <ul>
        <TeamRow index={0} team={team} />
      </ul>,
      "/",
      queryClient
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Mechanical" })
    );
    fireEvent.click(await screen.findByRole("button", { name: "Delete team" }));

    await waitFor(() => {
      expect(list()).toEqual([]);
    });
    server.refuse();
    await waitFor(() => {
      expect(list()).toEqual([team]);
    });
  });

  describe("on a phone", () => {
    beforeEach(stubPhone);

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    const openActions = async (): Promise<HTMLElement> => {
      fireEvent.click(
        await screen.findByRole("button", { name: "Team actions, Mechanical" })
      );

      return await screen.findByRole("menu");
    };

    it("folds renaming and deleting into one menu", async () => {
      renderWithRouter(
        <ul>
          <TeamRow index={0} team={team} />
        </ul>
      );

      const menu = await openActions();

      expect(
        within(menu)
          .getAllByRole("menuitem")
          .map((item) => item.textContent)
      ).toEqual(["Rename", "Delete"]);
      expect(
        screen.queryByRole("button", { name: "Rename Mechanical" })
      ).toBeNull();
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Rename" }));

      const name = await screen.findByLabelText("Team name");
      expect(name).toHaveProperty("value", "Mechanical");
    });

    it("deletes the team from the menu only after confirming", async () => {
      renderWithRouter(
        <ul>
          <TeamRow index={0} team={team} />
        </ul>
      );

      const menu = await openActions();
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      await screen.findByRole("alertdialog");
      expect(calls.deleteTeam).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Delete team" }));

      await waitFor(() => {
        expect(calls.deleteTeam).toHaveBeenCalled();
      });
    });
  });
});
