import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CollaboratorsDialog } from "@/routes/_auth/events/$eventId/-components/collaborators/collaborators-dialog";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";

import { renderWithRouter } from "../../../../../../render-with-router";
import { calls, resetCalls } from "../people-orpc-mock";

const { people } = vi.hoisted(() => ({
  people: { members: [] as object[], teams: [] as object[] },
}));

vi.mock("@/utils/orpc", async () => {
  const { orpcMock } = await import("../people-orpc-mock");
  const { orpc } = orpcMock;

  return {
    orpc: {
      ...orpc,
      team: {
        ...orpc.team,
        list: {
          ...orpc.team.list,
          queryOptions: () => ({
            queryKey: ["team", "list"],
            queryFn: () => people.teams,
          }),
        },
      },
      eventMember: {
        ...orpc.eventMember,
        list: {
          ...orpc.eventMember.list,
          queryOptions: () => ({
            queryKey: ["eventMember", "list"],
            queryFn: () => people.members,
          }),
        },
      },
    },
  };
});

const EVENT_ID = "evt_01jh0000000000000000000000";
const organiser: Member = {
  allTeams: true,
  email: "grace@example.com",
  eventId: EVENT_ID,
  id: "mbr_01jh0000000000000000000001",
  name: "Grace Hopper",
  role: "organiser",
  status: "active",
  teamIds: [],
  userId: "usr_1",
};
const host: Member = {
  allTeams: false,
  email: "ada@example.com",
  eventId: EVENT_ID,
  id: "mbr_01jh0000000000000000000002",
  name: null,
  role: "host",
  status: "invited",
  teamIds: [],
  userId: null,
};

const openDialog = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Collaborators" }));

  return await screen.findByRole("dialog", { name: "Collaborators" });
};

const ADA_TEAMS = /^Teams for ada@example.com/u;

describe("CollaboratorsDialog", () => {
  beforeEach(() => {
    resetCalls();
    people.members = [organiser, host];
    people.teams = [];
  });

  it("lists everyone running the event, marking you", async () => {
    renderWithRouter(<CollaboratorsDialog eventId={EVENT_ID} userId="usr_1" />);

    const dialog = await openDialog();

    const you = (await within(dialog).findByText("grace@example.com")).closest(
      "li"
    );
    expect(you?.textContent).toContain("You");
    within(dialog).getByText("ada@example.com");
  });

  it("invites people from the same dialog", async () => {
    renderWithRouter(<CollaboratorsDialog eventId={EVENT_ID} userId="usr_1" />);

    const dialog = await openDialog();
    fireEvent.change(within(dialog).getByLabelText("Email addresses"), {
      target: { value: "alan@example.com" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send invites" })
    );

    await waitFor(() => {
      expect(calls.invite).toHaveBeenCalled();
    });
    screen.getByRole("dialog", { name: "Collaborators" });
  });

  it("shows a team added from a host's menu without a reload", async () => {
    const design = { id: "team_01jh0000000000000000000001", name: "Design" };
    calls.createTeam.mockImplementation(() => {
      people.teams = [design];
      return design;
    });
    renderWithRouter(<CollaboratorsDialog eventId={EVENT_ID} userId="usr_1" />);

    const dialog = await openDialog();
    const adaTeams = await within(dialog).findByRole("button", {
      name: ADA_TEAMS,
    });
    fireEvent.click(adaTeams);
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Add new team…" })
    );
    const addTeam = await screen.findByRole("dialog", { name: "Add a team" });
    fireEvent.change(within(addTeam).getByLabelText("Team name"), {
      target: { value: "Design" },
    });
    fireEvent.click(within(addTeam).getByRole("button", { name: "Add team" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog", { name: "Add a team" })).toBeNull();
    });
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Collaborators" })).getByRole(
        "button",
        { name: ADA_TEAMS }
      )
    );
    await screen.findByRole("menuitemcheckbox", { name: "Design" });
  });
});
