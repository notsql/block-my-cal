import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";
import { MemberRow } from "@/routes/_auth/events/$eventId/hosts/-components/member-row";

import { renderWithRouter } from "../../../../../../render-with-router";
import { calls, resetCalls } from "../../-components/people-orpc-mock";

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../-components/people-orpc-mock")).orpcMock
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
  role: "host",
  status: "invited",
  teamIds: ["team_01jh0000000000000000000002"],
  userId: null,
};

const renderRow = (
  overrides: Partial<Member> = {},
  { canRemove = true, isYou = false } = {}
) =>
  renderWithRouter(
    <ul>
      <MemberRow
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

  it("can put the host on every team", async () => {
    renderRow();

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Teams for ada@example.com: Software",
      })
    );
    fireEvent.click(
      await screen.findByRole("menuitemcheckbox", { name: "All teams" })
    );

    await waitFor(() => {
      expect(calls.setTeams).toHaveBeenCalled();
    });
    expect(calls.setTeams.mock.calls[0]?.[0]).toMatchObject({
      teamIds: [],
      allTeams: true,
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

  it("warns when a host is on no team", async () => {
    renderRow({ teamIds: [] });

    await screen.findByText("Not on a team yet, so they won't be scheduled.");
  });

  it("does not warn for a host on every team", async () => {
    renderRow({ allTeams: true, teamIds: [] });

    await screen.findByText("ada@example.com");
    expect(
      screen.queryByText("Not on a team yet, so they won't be scheduled.")
    ).toBeNull();
  });
});
