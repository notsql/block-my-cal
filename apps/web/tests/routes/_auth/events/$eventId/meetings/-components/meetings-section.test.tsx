import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Meeting } from "@/routes/_auth/events/$eventId/meetings/-components/meeting-types";
import { MeetingsSection } from "@/routes/_auth/events/$eventId/meetings/-components/meetings-section";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";
import { EVENT_ID, meetingFixture, teams } from "./meeting-fixture";

const { calls } = vi.hoisted(() => ({
  calls: {
    cancel: vi.fn(),
    reassign: vi.fn(),
    release: vi.fn(),
    send: vi.fn(),
  },
}));

vi.mock("@/utils/orpc", () => {
  const mutation = (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  });

  return {
    orpc: {
      meeting: {
        cancel: mutation(calls.cancel),
        release: mutation(calls.release),
        send: mutation(calls.send),
        list: { key: () => ["meeting", "list"] },
        listMine: { key: () => ["meeting", "listMine"] },
      },
      meetingEdit: { reassign: mutation(calls.reassign) },
      guest: { list: { key: () => ["guest", "list"] } },
      event: { dashboard: { key: () => ["event", "dashboard"] } },
    },
  };
});

const HOSTS_TOLD = /hosts/u;
const ANY_ACTIONS = /Meeting actions/u;
const DRAFT_NAME = "Sat 09/01 10:00–10:30";
const SENT_NAME = "Sun 10/01 09:00–09:30";

const draft = meetingFixture();
const flagged = meetingFixture({
  id: "mtg_01jh0000000000000000000002",
  needsAttention: true,
  startsAt: new Date("2027-01-09T03:00:00Z"),
  endsAt: new Date("2027-01-09T03:30:00Z"),
  guests: [
    {
      acceptedAt: null,
      email: "alan@example.com",
      id: "gst_01jh0000000000000000000002",
      name: "Alan Turing",
    },
  ],
});
const sent = meetingFixture({
  id: "mtg_01jh0000000000000000000003",
  status: "sent",
  sentAt: new Date("2027-01-08T02:00:00Z"),
  startsAt: new Date("2027-01-10T01:00:00Z"),
  endsAt: new Date("2027-01-10T01:30:00Z"),
  format: "in_person",
  room: { id: "room_01jh0000000000000000000001", name: "Seminar Room 1" },
  guests: [
    {
      acceptedAt: new Date("2027-01-08T03:00:00Z"),
      email: "ada@example.com",
      id: "gst_01jh0000000000000000000003",
      name: "Ada Lovelace",
    },
  ],
});

const renderSection = (
  meetings: Meeting[] = [draft, flagged, sent],
  event = eventFixture()
) =>
  renderWithRouter(
    <MeetingsSection event={event} meetings={meetings} teams={teams} />
  );

const rowOf = async (guestName: string): Promise<HTMLElement> => {
  const row = (await screen.findByText(guestName)).closest("li[data-meeting]");

  if (!(row instanceof HTMLElement)) {
    throw new Error(`No meeting row for ${guestName}`);
  }

  return row;
};

const chooseAction = async (meetingName: string, action: string) => {
  fireEvent.click(
    await screen.findByRole("button", {
      name: `Meeting actions, ${meetingName}`,
    })
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: action }));
};

describe("MeetingsSection", () => {
  beforeEach(() => {
    calls.cancel.mockReset().mockResolvedValue({});
    calls.reassign.mockReset().mockResolvedValue({ warnings: [] });
    calls.release.mockReset().mockResolvedValue(undefined);
    calls.send.mockReset().mockResolvedValue([]);
  });

  it("shows each meeting's time, status, teams, panel and guests", async () => {
    renderSection();

    const row = await rowOf("Grace Hopper");
    within(row).getByText("10:00–10:30");
    within(row).getByText("Draft");
    within(row).getByText("Software");
    within(row).getByText("host@example.com");
    within(row).getByText("Online");

    const sentRow = await rowOf("Ada Lovelace");
    within(sentRow).getByText("Sent");
    within(sentRow).getByText("Seminar Room 1");
    within(sentRow).getByText("(accepted)");
  });

  it("flags meetings that need attention", async () => {
    renderSection();

    within(await rowOf("Alan Turing")).getByText("Needs attention");
    expect(
      within(await rowOf("Grace Hopper")).queryByText("Needs attention")
    ).toBeNull();
  });

  it("groups meetings under their day", async () => {
    renderSection();

    await screen.findByRole("heading", { name: "Sat 09/01" });
    screen.getByRole("heading", { name: "Sun 10/01" });
  });

  it("says there are no meetings yet", async () => {
    renderSection([]);

    await screen.findByText("No meetings yet.");
    expect(screen.queryByRole("combobox")).toBeNull();
  });

  it("filters by status, with a count for each", async () => {
    renderSection();

    const show = await screen.findByRole("combobox", { name: "Show" });
    within(show).getByRole("option", { name: "All meetings (3)" });
    within(show).getByRole("option", { name: "Needs attention (1)" });
    within(show).getByRole("option", { name: "Drafts (2)" });

    fireEvent.change(show, { target: { value: "sent" } });

    screen.getByText("Ada Lovelace");
    expect(screen.queryByText("Grace Hopper")).toBeNull();
  });

  it("says when nothing matches", async () => {
    renderSection([draft]);

    fireEvent.change(await screen.findByRole("combobox", { name: "Show" }), {
      target: { value: "cancelled" },
    });

    screen.getByText("No meetings match.");
  });

  it("sends the drafts that are ready, after a warning about emails", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Select all drafts" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Send 1 meeting" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Send 1 meeting?",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));

    await waitFor(() => {
      expect(calls.send.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingIds: [draft.id],
      });
    });
  });

  it("sends a draft picked by hand", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: `Select meeting, ${DRAFT_NAME}`,
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Send 1 meeting" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Send",
      })
    );

    await waitFor(() => {
      expect(calls.send).toHaveBeenCalledOnce();
    });
  });

  it("will not select a draft that needs attention", async () => {
    renderSection();

    const box = await screen.findByRole("checkbox", {
      name: "Select meeting, Sat 09/01 11:00–11:30",
    });

    expect(
      box.getAttribute("aria-disabled") ?? box.getAttribute("disabled")
    ).not.toBeNull();
  });

  it("cancels a sent meeting, warning that its hosts are told", async () => {
    renderSection();

    await chooseAction(SENT_NAME, "Cancel meeting");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Cancel this meeting?",
    });
    within(dialog).getByText(HOSTS_TOLD);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Cancel meeting" })
    );

    await waitFor(() => {
      expect(calls.cancel.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: sent.id,
      });
    });
  });

  it("releases a guest so they can choose again", async () => {
    renderSection();

    await chooseAction(DRAFT_NAME, "Release Grace Hopper");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Release Grace Hopper?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Release guest" })
    );

    await waitFor(() => {
      expect(calls.release.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
        guestId: draft.guests[0]?.id,
      });
    });
  });

  it("finds a draft a new panel straight away", async () => {
    renderSection();

    await chooseAction(DRAFT_NAME, "Find a new panel");

    await waitFor(() => {
      expect(calls.reassign.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        meetingId: draft.id,
      });
    });
  });

  it("asks before finding a sent meeting a new panel", async () => {
    renderSection();

    await chooseAction(SENT_NAME, "Find a new panel");
    const dialog = await screen.findByRole("alertdialog", {
      name: "Find a new panel?",
    });
    expect(calls.reassign).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Find a new panel" })
    );

    await waitFor(() => {
      expect(calls.reassign).toHaveBeenCalledOnce();
    });
  });

  it("offers nothing to do on a cancelled meeting", async () => {
    renderSection([meetingFixture({ status: "cancelled" })]);

    await screen.findByText("Cancelled");
    expect(screen.queryByRole("button", { name: ANY_ACTIONS })).toBeNull();
  });

  it("only shows hosts their meetings", async () => {
    renderSection([draft], eventFixture({ role: "host" }));

    await screen.findByText("Grace Hopper");
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: ANY_ACTIONS })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Select all drafts" })
    ).toBeNull();
  });
});
