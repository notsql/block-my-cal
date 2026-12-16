import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SharePopover } from "@/routes/_auth/events/$eventId/-components/share-popover";

import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../cached-list";
import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { close, mutation, open, setup } = vi.hoisted(() => ({
  close: vi.fn(),
  mutation: (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  }),
  open: vi.fn(),
  setup: { teams: [] as object[], members: [] as object[] },
}));

const TEAM = { eventId: "evt_1", id: "team_1", name: "Mechanical" };
const HOST = {
  allTeams: true,
  email: "ada@example.com",
  eventId: "evt_1",
  id: "mbr_2",
  role: "host",
  status: "active",
  teamIds: [],
  userId: "usr_2",
};

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      open: mutation(open),
      close: mutation(close),
      get: { key: () => ["event", "get"] },
      list: { key: () => ["event", "list"] },
    },
    team: {
      list: {
        queryOptions: () => ({
          queryKey: ["team", "list"],
          queryFn: () => setup.teams,
        }),
      },
    },
    eventMember: {
      list: {
        queryOptions: () => ({
          queryKey: ["eventMember", "list"],
          queryFn: () => setup.members,
        }),
      },
    },
  },
}));

const openShare = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Share" }));

  return await screen.findByRole("dialog", { name: "Share" });
};

// A draft's button waits until the setup check has loaded.
const readyButton = async (name: string) => {
  const panel = await openShare();
  const button = await within(panel).findByRole("button", { name });

  await waitFor(() => {
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  return button;
};

describe("SharePopover", () => {
  beforeEach(() => {
    close.mockReset().mockResolvedValue({});
    open.mockReset().mockResolvedValue({});
    setup.teams = [TEAM];
    setup.members = [HOST];
  });

  it("shares the booking link and the booking status", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderWithRouter(<SharePopover event={eventFixture({ status: "open" })} />);

    const panel = await openShare();

    within(panel).getByRole("button", { name: "Close bookings" });
    fireEvent.click(within(panel).getByRole("button", { name: "Copy link" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/book/robotics-2027`
      );
    });
  });

  it("explains personal links when only invited guests can book", async () => {
    renderWithRouter(
      <SharePopover event={eventFixture({ access: "invite_only" })} />
    );

    const panel = await openShare();

    expect(
      within(panel).queryByRole("button", { name: "Copy link" })
    ).toBeNull();
    within(panel).getByText(
      "Each guest you invite gets their own link by email."
    );
  });

  it("opens a draft event for bookings", async () => {
    const event = eventFixture({ status: "draft" });
    renderWithRouter(<SharePopover event={event} />);

    fireEvent.click(await readyButton("Open for bookings"));

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
    expect(open.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("shows the event open before the server answers", async () => {
    open.mockImplementation(neverSettles);
    const event = eventFixture({ status: "draft" });
    const { list, queryClient } = cachedList(["event", "get"], event);
    renderWithRouter(<SharePopover event={event} />, "/", queryClient);

    fireEvent.click(await readyButton("Open for bookings"));

    await waitFor(() => {
      expect(list()).toMatchObject({ status: "open" });
    });
  });

  it("shows the event closed at once, and open again if closing fails", async () => {
    const server = refusedLater();
    close.mockImplementation(server.call);
    const event = eventFixture({ status: "open" });
    const { list, queryClient } = cachedList(["event", "get"], event);
    renderWithRouter(<SharePopover event={event} />, "/", queryClient);

    fireEvent.click(await readyButton("Close bookings"));

    await waitFor(() => {
      expect(list()).toMatchObject({ status: "closed" });
    });
    server.refuse();
    await waitFor(() => {
      expect(list()).toMatchObject({ status: "open" });
    });
  });

  it("closes an open event", async () => {
    const event = eventFixture({ status: "open" });
    renderWithRouter(<SharePopover event={event} />);

    const panel = await openShare();
    fireEvent.click(
      await within(panel).findByRole("button", { name: "Close bookings" })
    );

    await waitFor(() => {
      expect(close).toHaveBeenCalled();
    });
    expect(close.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("reopens a closed event", async () => {
    renderWithRouter(
      <SharePopover event={eventFixture({ status: "closed" })} />
    );

    const panel = await openShare();
    fireEvent.click(
      await within(panel).findByRole("button", { name: "Reopen bookings" })
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
  });

  it("asks first when the event has no hosts yet, but not about teams", async () => {
    setup.teams = [];
    setup.members = [];
    renderWithRouter(
      <SharePopover event={eventFixture({ status: "draft" })} />
    );

    fireEvent.click(await readyButton("Open for bookings"));

    const dialog = await screen.findByRole("alertdialog");
    // Guests book with All while there are no teams.
    expect(dialog.textContent).not.toContain("No teams yet");
    expect(dialog.textContent).toContain("No hosts yet");
    expect(open).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Open anyway" }));

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
  });

  it("lets you go back to setting up instead", async () => {
    setup.members = [];
    renderWithRouter(
      <SharePopover event={eventFixture({ status: "draft" })} />
    );

    fireEvent.click(await readyButton("Open for bookings"));
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Keep setting up" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(open).not.toHaveBeenCalled();
  });
});
