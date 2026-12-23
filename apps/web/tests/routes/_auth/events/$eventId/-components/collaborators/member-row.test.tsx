import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemberRow } from "@/routes/_auth/events/$eventId/-components/collaborators/member-row";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";
import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../../cached-list";
import {
  openSelect,
  pickSelectOption,
} from "../../../../../../pick-select-option";
import { renderWithRouter } from "../../../../../../render-with-router";
import { calls, resetCalls } from "../people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../people-orpc-mock")).orpcMock
);

const EVENT_ID = "evt_01jh0000000000000000000000";
const teams = [
  {
    eventId: EVENT_ID,
    id: "team_01jh0000000000000000000001",
    name: "Mechanical",
  },
  {
    eventId: EVENT_ID,
    id: "team_01jh0000000000000000000002",
    name: "Software",
  },
];
const member: Member = {
  allTeams: false,
  email: "ada@example.com",
  eventId: EVENT_ID,
  id: "mbr_01jh0000000000000000000000",
  name: null,
  role: "host",
  status: "invited",
  teamIds: ["team_01jh0000000000000000000002"],
  userId: null,
};

const renderRow = (
  overrides: Partial<Member> = {},
  {
    canChangeRole = true,
    canDemote = true,
    canRemove = true,
    isYou = false,
  } = {}
) =>
  renderWithRouter(
    <ul>
      <MemberRow
        canChangeRole={canChangeRole}
        canDemote={canDemote}
        canRemove={canRemove}
        isYou={isYou}
        member={{ ...member, ...overrides }}
        teams={teams}
      />
    </ul>
  );

describe("MemberRow", () => {
  beforeEach(resetCalls);

  it("shows the role, status and teams", async () => {
    renderRow();

    await screen.findByText("ada@example.com");
    screen.getByText("Host");
    screen.getByText("Invited");
    screen.getByRole("button", { name: "Teams for ada@example.com: Software" });
  });

  it("changes the person's role", async () => {
    renderRow();

    await pickSelectOption("Role for ada@example.com", "Organiser");

    await waitFor(() => {
      expect(calls.setRole).toHaveBeenCalled();
    });
    expect(calls.setRole.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      memberId: member.id,
      role: "organiser",
    });
  });

  it.each([
    ["host", "Host"],
    ["organiser", "Organiser"],
  ] as const)(
    "shows a role of %s as text when it cannot be changed",
    async (role, label) => {
      renderRow({ role, status: "active" }, { canChangeRole: false });

      await screen.findByText("ada@example.com");
      expect(screen.queryByRole("combobox")).toBeNull();
      screen.getByText(label);
    }
  );

  it("does not offer to make the last organiser a host", async () => {
    renderRow({ role: "organiser", status: "active" }, { canDemote: false });

    const list = await openSelect("Role for ada@example.com");

    expect(
      within(list)
        .getByRole("option", { name: "Host" })
        .getAttribute("aria-disabled")
    ).toBe("true");
  });

  it("adds a new team from the teams menu and puts the host on it", async () => {
    calls.createTeam.mockResolvedValue({
      eventId: EVENT_ID,
      id: "team_01jh0000000000000000000009",
      name: "Design",
    });
    renderRow();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: Software",
      })
    );
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Add new team…" })
    );
    const dialog = await screen.findByRole("dialog", { name: "Add a team" });
    fireEvent.change(within(dialog).getByLabelText("Team name"), {
      target: { value: "Design" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add team" }));

    await waitFor(() => {
      expect(calls.setTeams).toHaveBeenCalled();
    });
    expect(calls.setTeams.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      memberId: member.id,
      teamIds: [
        "team_01jh0000000000000000000002",
        "team_01jh0000000000000000000009",
      ],
      allTeams: false,
    });
  });

  it("sends the invitation again while it is pending", async () => {
    renderRow();

    fireEvent.click(
      await screen.findByRole("button", { name: "Resend invite" })
    );

    await waitFor(() => {
      expect(calls.resendInvite).toHaveBeenCalled();
    });
    expect(calls.resendInvite.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      memberId: member.id,
    });
  });

  it("only offers a resend for a pending invitation", async () => {
    renderRow({ status: "active" });

    await screen.findByText("ada@example.com");
    expect(screen.queryByRole("button", { name: "Resend invite" })).toBeNull();
  });

  it("adds a team the host interviews for", async () => {
    renderRow();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: Software",
      })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "Mechanical" })
    );

    await waitFor(() => {
      expect(calls.setTeams).toHaveBeenCalled();
    });
    expect(calls.setTeams.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      memberId: member.id,
      teamIds: [
        "team_01jh0000000000000000000002",
        "team_01jh0000000000000000000001",
      ],
      allTeams: false,
    });
  });

  it("puts the host in All as well as their teams", async () => {
    renderRow();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: Software",
      })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "All" })
    );

    await waitFor(() => {
      expect(calls.setTeams).toHaveBeenCalled();
    });
    expect(calls.setTeams.mock.calls[0]?.[0]).toMatchObject({
      teamIds: ["team_01jh0000000000000000000002"],
      allTeams: true,
    });
  });

  it("keeps a host in All when they join a team", async () => {
    renderRow({ allTeams: true, teamIds: [] });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: All",
      })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "Mechanical" })
    );

    await waitFor(() => {
      expect(calls.setTeams).toHaveBeenCalled();
    });
    expect(calls.setTeams.mock.calls[0]?.[0]).toMatchObject({
      teamIds: ["team_01jh0000000000000000000001"],
      allTeams: true,
    });
  });

  it("names All beside the host's teams", async () => {
    renderRow({ allTeams: true });

    await screen.findByRole("button", {
      name: "Teams for ada@example.com: All, Software",
    });
  });

  it("counts a host on no team as in All, which they cannot leave", async () => {
    renderRow({ teamIds: [] });

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: All",
      })
    );
    const all = await screen.findByRole("menuitemcheckbox", { name: "All" });

    expect(all.getAttribute("aria-checked")).toBe("true");
    expect(all.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows the host's new teams before the server answers", async () => {
    calls.setTeams.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["eventMember", "list"], [member]);
    renderWithRouter(
      <ul>
        <MemberRow
          canChangeRole
          canDemote
          canRemove
          isYou={false}
          member={member}
          teams={teams}
        />
      </ul>,
      "/",
      queryClient
    );

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: Software",
      })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "Mechanical" })
    );

    await waitFor(() => {
      expect(list()).toMatchObject([
        {
          allTeams: false,
          teamIds: [
            "team_01jh0000000000000000000002",
            "team_01jh0000000000000000000001",
          ],
        },
      ]);
    });
  });

  it("shows a new role before the server answers", async () => {
    calls.setRole.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["eventMember", "list"], [member]);
    renderWithRouter(
      <ul>
        <MemberRow
          canChangeRole
          canDemote
          canRemove
          isYou={false}
          member={member}
          teams={teams}
        />
      </ul>,
      "/",
      queryClient
    );

    await pickSelectOption("Role for ada@example.com", "Organiser");

    await waitFor(() => {
      expect(list()).toMatchObject([{ role: "organiser" }]);
    });
  });

  it("drops a removed person at once, and brings them back if it fails", async () => {
    const server = refusedLater();
    calls.remove.mockImplementation(server.call);
    const { list, queryClient } = cachedList(["eventMember", "list"], [member]);
    renderWithRouter(
      <ul>
        <MemberRow
          canChangeRole
          canDemote
          canRemove
          isYou={false}
          member={member}
          teams={teams}
        />
      </ul>,
      "/",
      queryClient
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove ada@example.com" })
    );
    fireEvent.click(await screen.findByRole("button", { name: "Remove" }));

    await waitFor(() => {
      expect(list()).toEqual([]);
    });
    server.refuse();
    await waitFor(() => {
      expect(list()).toEqual([member]);
    });
  });

  it("removes the person only after confirming", async () => {
    renderRow();

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove ada@example.com" })
    );
    await screen.findByRole("alertdialog");
    expect(calls.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() => {
      expect(calls.remove).toHaveBeenCalled();
    });
    expect(calls.remove.mock.calls[0]?.[0]).toEqual({
      eventId: EVENT_ID,
      memberId: member.id,
    });
  });

  it("marks your own row", async () => {
    renderRow({ role: "organiser", status: "active" }, { isYou: true });

    await screen.findByText("You");
  });

  it("offers no Remove when the event would be left without an organiser", async () => {
    renderRow({ role: "organiser", status: "active" }, { canRemove: false });

    await screen.findByText("ada@example.com");
    expect(
      screen.queryByRole("button", { name: "Remove ada@example.com" })
    ).toBeNull();
  });

  it("warns you before you leave the event yourself", async () => {
    const { router } = renderRow(
      { role: "organiser", status: "active" },
      { isYou: true }
    );

    fireEvent.click(await screen.findByRole("button", { name: "Leave event" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("You will lose access to this event.");
    fireEvent.click(
      screen.getByRole("button", { name: "Leave event", hidden: false })
    );

    await waitFor(() => {
      expect(calls.remove).toHaveBeenCalled();
    });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events");
    });
  });

  it("does not warn about a host on no team, who is in All", async () => {
    renderRow({ teamIds: [] });

    await screen.findByText("ada@example.com");
    expect(
      screen.queryByText("Not on a team yet, so they won't be scheduled.")
    ).toBeNull();
  });
});
