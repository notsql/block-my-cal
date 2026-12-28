import { useQuery } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TeamsSection } from "@/routes/_auth/events/$eventId/settings/teams/-components/teams-section";

import { cachedList, refusedLater } from "../../../../../../../cached-list";
import { follows } from "../../../../../../../components/booking/question-queries";
import { renderWithRouter } from "../../../../../../../render-with-router";
import { stubPhone } from "../../../../../../../stub-phone";
import { calls, resetCalls } from "../../../-components/people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../-components/people-orpc-mock")).orpcMock
);

const EVENT_ID = "evt_01jh0000000000000000000000";
const EMPTY_HINT =
  "Add a team for each group guests can ask to meet. Until then, hosts in All take every booking.";
const WIDTHS = [
  ["a wide screen", () => undefined],
  ["a phone", stubPhone],
] as const;

const mechanical = {
  eventId: EVENT_ID,
  id: "team_01jh0000000000000000000001",
  name: "Mechanical",
};

// The teams as their page reads them, so a new one shows before the server answers.
const TeamsPage = ({ load }: { load: () => (typeof mechanical)[] }) => {
  const { data = [] } = useQuery({
    queryFn: load,
    queryKey: ["team", "list", { input: {} }],
    staleTime: Number.POSITIVE_INFINITY,
  });

  return <TeamsSection eventId={EVENT_ID} teams={data} />;
};

const submitTeam = (dialog: HTMLElement) => {
  fireEvent.change(within(dialog).getByLabelText("Team name"), {
    target: { value: "Mechanical" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Add team" }));
};

describe("TeamsSection", () => {
  beforeEach(resetCalls);

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(WIDTHS)(
    "says there are no teams yet, what they are for, and offers one way to add one, on %s",
    async (_width, setWidth) => {
      setWidth();
      renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

      const title = await screen.findByText("No teams yet");
      const hint = screen.getByText(EMPTY_HINT);
      // Finding one by role also means there is no second button.
      const add = screen.getByRole("button", { name: "Add team" });
      expect(follows(title, hint)).toBe(true);
      expect(follows(hint, add)).toBe(true);
    }
  );

  it.each(WIDTHS)(
    "keeps the dialog open while the first team is listed but not yet saved, on %s",
    async (_width, setWidth) => {
      setWidth();
      const server = refusedLater(
        new Error("[team] This event already has a team with that name")
      );
      const saved = Promise.withResolvers<typeof mechanical>();
      calls.createTeam
        .mockImplementationOnce(server.call)
        .mockImplementationOnce(() => saved.promise);
      let stored: (typeof mechanical)[] = [];
      const { queryClient } = cachedList(["team", "list"], stored);
      const openDialog = () =>
        screen.getByRole("dialog", { name: "Add a team" });
      renderWithRouter(<TeamsPage load={() => stored} />, "/", queryClient);

      await screen.findByText("No teams yet");
      fireEvent.click(screen.getByRole("button", { name: "Add team" }));
      submitTeam(await screen.findByRole("dialog", { name: "Add a team" }));
      await screen.findByText("Mechanical");
      openDialog();

      server.refuse();
      await within(openDialog()).findByText(
        "This event already has a team with that name"
      );
      await screen.findByText("No teams yet");

      submitTeam(openDialog());
      await screen.findByText("Mechanical");
      openDialog();

      stored = [mechanical];
      saved.resolve(mechanical);
      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });
      screen.getByText("Mechanical");
      screen.getByRole("button", { name: "Add team" });
    }
  );

  it("adds a team from a dialog, not an inline form", async () => {
    renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

    expect(screen.queryByLabelText("Team name")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Add team" }));

    const dialog = await screen.findByRole("dialog", { name: "Add a team" });
    submitTeam(dialog);

    await waitFor(() => {
      expect(calls.createTeam).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  describe("on a phone", () => {
    beforeEach(stubPhone);

    it("leads back to the settings list", async () => {
      renderWithRouter(<TeamsSection eventId={EVENT_ID} teams={[]} />);

      const back = await screen.findByRole("link", { name: "Settings" });

      expect(back.getAttribute("href")).toBe(`/events/${EVENT_ID}/settings`);
    });
  });
});
