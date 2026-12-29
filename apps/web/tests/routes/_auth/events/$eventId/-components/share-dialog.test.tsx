import { ORPCError } from "@orpc/client";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ShareDialog } from "@/routes/_auth/events/$eventId/-components/share-dialog";

import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../cached-list";
import { waitForLoadedCode } from "../../../../../loaded-code";
import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { close, listMembers, listTeams, mutation, open } = vi.hoisted(() => ({
  close: vi.fn(),
  listMembers: vi.fn(),
  listTeams: vi.fn(),
  mutation: (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  }),
  open: vi.fn(),
}));

const NEEDS_AVAILABILITY =
  "At least one person needs to set their availability before you can open bookings.";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      open: mutation(open),
      close: mutation(close),
      update: mutation(vi.fn()),
      get: { key: () => ["event", "get"], queryKey: () => ["event", "get"] },
      list: { key: () => ["event", "list"] },
    },
    team: {
      list: {
        queryOptions: () => ({
          queryKey: ["team", "list"],
          queryFn: listTeams,
        }),
      },
    },
    eventMember: {
      list: {
        queryOptions: () => ({
          queryKey: ["eventMember", "list"],
          queryFn: listMembers,
        }),
      },
    },
  },
}));

const openShare = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Share" }));
  await waitForLoadedCode();

  return await screen.findByRole("dialog", { name: "Share" });
};

const statusButton = async (name: string) =>
  within(await openShare()).getByRole("button", { name });

describe("ShareDialog", () => {
  beforeEach(() => {
    close.mockReset().mockResolvedValue({});
    open.mockReset().mockResolvedValue({});
    listMembers.mockReset().mockResolvedValue([]);
    listTeams.mockReset().mockResolvedValue([]);
    vi.mocked(toast.error).mockReset();
  });

  it("shares the booking link and the booking status", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderWithRouter(<ShareDialog event={eventFixture({ status: "open" })} />);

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
      <ShareDialog event={eventFixture({ access: "invite_only" })} />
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
    renderWithRouter(<ShareDialog event={event} />);

    fireEvent.click(await statusButton("Open for bookings"));

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
    expect(open.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("shows the event open before the server answers", async () => {
    open.mockImplementation(neverSettles);
    const event = eventFixture({ status: "draft" });
    const { list, queryClient } = cachedList(["event", "get"], event);
    renderWithRouter(<ShareDialog event={event} />, "/", queryClient);

    fireEvent.click(await statusButton("Open for bookings"));

    await waitFor(() => {
      expect(list()).toMatchObject({ status: "open" });
    });
  });

  it("shows the event closed at once, and open again if closing fails", async () => {
    const server = refusedLater();
    close.mockImplementation(server.call);
    const event = eventFixture({ status: "open" });
    const { list, queryClient } = cachedList(["event", "get"], event);
    renderWithRouter(<ShareDialog event={event} />, "/", queryClient);

    fireEvent.click(await statusButton("Close bookings"));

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
    renderWithRouter(<ShareDialog event={event} />);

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
      <ShareDialog event={eventFixture({ status: "closed" })} />
    );

    const panel = await openShare();
    fireEvent.click(
      await within(panel).findByRole("button", { name: "Reopen bookings" })
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
  });

  it("opens a draft straight away, without looking at its members or teams", async () => {
    // Were they asked for, these would never arrive.
    listMembers.mockImplementation(neverSettles);
    listTeams.mockImplementation(neverSettles);
    renderWithRouter(<ShareDialog event={eventFixture({ status: "draft" })} />);

    const button = await statusButton("Open for bookings");
    expect(button.hasAttribute("disabled")).toBe(false);
    fireEvent.click(button);

    await waitFor(() => {
      expect(open).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(listMembers).not.toHaveBeenCalled();
    expect(listTeams).not.toHaveBeenCalled();
  });

  it.each([
    ["draft", "Open for bookings"],
    ["closed", "Reopen bookings"],
  ] as const)(
    "says why the server would not open a %s event, and shows its old status again",
    async (status, name) => {
      const server = refusedLater(
        new ORPCError("BAD_REQUEST", {
          message: `[event] ${NEEDS_AVAILABILITY}`,
        })
      );
      open.mockImplementation(server.call);
      const event = eventFixture({ status });
      const { list, queryClient } = cachedList(["event", "get"], event);
      renderWithRouter(<ShareDialog event={event} />, "/", queryClient);

      fireEvent.click(await statusButton(name));
      await waitFor(() => {
        expect(list()).toMatchObject({ status: "open" });
      });
      server.refuse();

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(NEEDS_AVAILABILITY);
      });
      expect(list()).toMatchObject({ status });
    }
  );
});
