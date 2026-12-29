import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CollaboratorsDialog } from "@/routes/_auth/events/$eventId/-components/collaborators/collaborators-dialog";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";

import { waitForLoadedCode } from "../../../../../../loaded-code";
import { renderWithRouter } from "../../../../../../render-with-router";
import { calls, resetCalls } from "../people-orpc-mock";

const { people } = vi.hoisted(() => ({
  people: {
    members: [] as object[] | Promise<object[]>,
    teams: [] as object[],
  },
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

const hostYou: Member = {
  ...host,
  email: "lin@example.com",
  id: "mbr_01jh0000000000000000000003",
  name: "Lin Chen",
  status: "active",
  userId: "usr_2",
};
const secondOrganiser: Member = {
  ...organiser,
  email: "alan@example.com",
  id: "mbr_01jh0000000000000000000004",
  name: "Alan Turing",
  userId: "usr_3",
};
const invitedOrganiser: Member = {
  ...organiser,
  email: "joan@example.com",
  id: "mbr_01jh0000000000000000000005",
  name: null,
  status: "invited",
  userId: null,
};

const findRow = async (
  dialog: HTMLElement,
  email: string
): Promise<HTMLElement> => {
  const row = (await within(dialog).findByText(email)).closest("li");

  if (!row) {
    throw new Error(`No row for ${email}`);
  }

  return row;
};

const openDialog = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Collaborators" }));
  await waitForLoadedCode();

  return await screen.findByRole("dialog", { name: "Collaborators" });
};

const REMOVE = /^Remove /u;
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
    await waitForLoadedCode();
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

  it("shows an organiser the Role field only once the members load", async () => {
    const loading = Promise.withResolvers<object[]>();
    people.members = loading.promise;
    renderWithRouter(<CollaboratorsDialog eventId={EVENT_ID} userId="usr_1" />);

    const dialog = await openDialog();
    within(dialog).getByLabelText("Email addresses");
    expect(within(dialog).queryByRole("combobox", { name: "Role" })).toBeNull();
    loading.resolve([organiser, host]);

    await within(dialog).findByRole("combobox", { name: "Role" });
  });

  describe("for a host", () => {
    beforeEach(() => {
      people.members = [
        organiser,
        secondOrganiser,
        invitedOrganiser,
        hostYou,
        host,
      ];
    });

    it("sends invites as a host, with no role to pick", async () => {
      renderWithRouter(
        <CollaboratorsDialog eventId={EVENT_ID} userId="usr_2" />
      );

      const dialog = await openDialog();
      await findRow(dialog, "lin@example.com");
      expect(
        within(dialog).queryByRole("combobox", { name: "Role" })
      ).toBeNull();
      fireEvent.change(within(dialog).getByLabelText("Email addresses"), {
        target: { value: "new@example.com" },
      });
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Send invites" })
      );

      await waitFor(() => {
        expect(calls.invite).toHaveBeenCalled();
      });
      expect(calls.invite.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        email: "new@example.com",
        role: "host",
      });
    });

    it.each([
      ["grace@example.com", "Organiser"],
      ["joan@example.com", "Organiser"],
      ["lin@example.com", "Host"],
      ["ada@example.com", "Host"],
    ])("shows the role of %s as the text %s", async (email, label) => {
      renderWithRouter(
        <CollaboratorsDialog eventId={EVENT_ID} userId="usr_2" />
      );

      const row = await findRow(await openDialog(), email);

      expect(within(row).queryByRole("combobox")).toBeNull();
      within(row).getByText(label);
    });

    it("offers to remove other hosts but no organiser", async () => {
      renderWithRouter(
        <CollaboratorsDialog eventId={EVENT_ID} userId="usr_2" />
      );

      const dialog = await openDialog();
      await findRow(dialog, "ada@example.com");

      const removals = within(dialog)
        .getAllByRole("button", { name: REMOVE })
        .map((button) => button.getAttribute("aria-label"));
      expect(removals).toEqual(["Remove ada@example.com"]);
    });

    it("lets them leave the event", async () => {
      renderWithRouter(
        <CollaboratorsDialog eventId={EVENT_ID} userId="usr_2" />
      );

      const row = await findRow(await openDialog(), "lin@example.com");

      within(row).getByRole("button", { name: "Leave event" });
    });
  });

  it("lets an organiser pick roles and remove anyone", async () => {
    people.members = [organiser, secondOrganiser, host];
    renderWithRouter(<CollaboratorsDialog eventId={EVENT_ID} userId="usr_1" />);

    const dialog = await openDialog();
    await findRow(dialog, "ada@example.com");

    within(dialog).getByRole("combobox", { name: "Role" });
    for (const { email } of [organiser, secondOrganiser, host]) {
      within(dialog).getByRole("combobox", { name: `Role for ${email}` });
    }
    within(dialog).getByRole("button", { name: "Leave event" });
    within(dialog).getByRole("button", { name: "Remove alan@example.com" });
    within(dialog).getByRole("button", { name: "Remove ada@example.com" });
  });
});
