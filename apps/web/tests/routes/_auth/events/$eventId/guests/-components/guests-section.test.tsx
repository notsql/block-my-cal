import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Guest } from "@/routes/_auth/events/$eventId/guests/-components/guest-types";
import { GuestsSection } from "@/routes/_auth/events/$eventId/guests/-components/guests-section";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";
import { EVENT_ID, guestFixture, teams } from "./guest-fixture";

const { calls } = vi.hoisted(() => ({
  calls: { invite: vi.fn(), remove: vi.fn() },
}));

vi.mock("@/utils/orpc", () => {
  const mutation = (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  });

  return {
    orpc: {
      guest: {
        invite: mutation(calls.invite),
        remove: mutation(calls.remove),
        list: { key: () => ["guest", "list"] },
      },
      event: { dashboard: { key: () => ["event", "dashboard"] } },
    },
  };
});

const CANCELLED_EMAIL = /email them that it is cancelled/u;
const grace = guestFixture();
const alan = guestFixture({
  email: "alan@example.com",
  id: "gst_01jh0000000000000000000002",
  meetingId: "mtg_01jh0000000000000000000001",
  name: "Alan Turing",
  status: "sent",
  teamIds: [],
});

const renderSection = (
  guests: Guest[] = [grace, alan],
  event = eventFixture()
) =>
  renderWithRouter(
    <GuestsSection event={event} guests={guests} teams={teams} />
  );

describe("GuestsSection", () => {
  beforeEach(() => {
    calls.invite.mockReset().mockResolvedValue({});
    calls.remove.mockReset().mockResolvedValue(undefined);
  });

  it("shows each guest's status, teams, slots and when they booked", async () => {
    renderSection([grace]);

    const row = (await screen.findByText("Grace Hopper")).closest("li");
    if (row === null) {
      throw new Error("No row for Grace Hopper");
    }

    within(row).getByText("grace@example.com");
    within(row).getByText("Waiting for a meeting");
    within(row).getByText("Software");
    within(row).getByText("2 slots");
    within(row).getByText("Booked 08/01/2027 18:05");
  });

  it("says there are no guests yet", async () => {
    renderSection([]);

    await screen.findByText("No guests yet.");
    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("finds guests by name or email", async () => {
    renderSection();

    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Search guests" }),
      {
        target: { value: "turing" },
      }
    );

    screen.getByText("Alan Turing");
    expect(screen.queryByText("Grace Hopper")).toBeNull();
  });

  it("filters by status, with a count for each", async () => {
    renderSection();

    const status = await screen.findByRole("combobox", { name: "Status" });
    within(status).getByRole("option", { name: "All guests (2)" });
    within(status).getByRole("option", { name: "Meeting sent (1)" });

    fireEvent.change(status, { target: { value: "sent" } });

    screen.getByText("Alan Turing");
    expect(screen.queryByText("Grace Hopper")).toBeNull();
  });

  it("says when nothing matches", async () => {
    renderSection();

    fireEvent.change(
      await screen.findByRole("searchbox", { name: "Search guests" }),
      {
        target: { value: "nobody" },
      }
    );

    screen.getByText("No guests match.");
  });

  it.each([
    ["an open event", eventFixture({ access: "open" })],
    ["a host", eventFixture({ access: "invite_only", role: "host" })],
  ])("offers no invites for %s", async (_case, event) => {
    renderSection([grace], event);

    await screen.findByText("Grace Hopper");
    expect(screen.queryByRole("button", { name: "Invite guest" })).toBeNull();
  });

  it("invites a guest by name and email", async () => {
    renderSection([], eventFixture({ access: "invite_only" }));

    fireEvent.click(
      await screen.findByRole("button", { name: "Invite guest" })
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Invite a guest",
    });
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Ada Lovelace" },
    });
    fireEvent.change(within(dialog).getByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Send invite" })
    );

    await waitFor(() => {
      expect(calls.invite.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        name: "Ada Lovelace",
        email: "ada@example.com",
      });
    });
  });

  it("warns that removing a guest with a sent meeting emails them", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Remove Alan Turing" })
    );
    const dialog = await screen.findByRole("alertdialog", {
      name: "Remove Alan Turing?",
    });
    within(dialog).getByText(CANCELLED_EMAIL);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove guest" })
    );

    await waitFor(() => {
      expect(calls.remove.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        guestId: alan.id,
      });
    });
  });

  it("lets only organisers remove guests", async () => {
    renderSection([grace], eventFixture({ role: "host" }));

    await screen.findByText("Grace Hopper");
    expect(
      screen.queryByRole("button", { name: "Remove Grace Hopper" })
    ).toBeNull();
  });
});
