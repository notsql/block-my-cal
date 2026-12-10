import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { EventActionsMenu } from "@/routes/_auth/events/$eventId/-components/event-actions-menu";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { close, mutation, open, remove, setup } = vi.hoisted(() => ({
  close: vi.fn(),
  mutation: (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  }),
  open: vi.fn(),
  remove: vi.fn(),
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
      delete: mutation(remove),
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

const openMenu = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Event actions" }));
};

// A draft's item waits until the setup check has loaded.
const readyItem = async (name: string) => {
  await openMenu();
  const item = await screen.findByRole("menuitem", { name });

  await waitFor(() => {
    expect(item.hasAttribute("data-disabled")).toBe(false);
  });

  return item;
};

describe("EventActionsMenu", () => {
  beforeEach(() => {
    close.mockReset().mockResolvedValue({});
    open.mockReset().mockResolvedValue({});
    remove.mockReset().mockResolvedValue(undefined);
    setup.teams = [TEAM];
    setup.members = [HOST];
  });

  it("lists what an organiser can do with the event", async () => {
    renderWithRouter(
      <EventActionsMenu event={eventFixture({ status: "open" })} />
    );

    await openMenu();

    await screen.findByRole("menuitem", { name: "Close bookings" });
    screen.getByRole("menuitem", { name: "Copy booking link" });
    screen.getByRole("menuitem", { name: "Delete event" });
  });

  it("does not offer deleting to hosts", async () => {
    renderWithRouter(
      <EventActionsMenu event={eventFixture({ role: "host" })} />
    );

    await openMenu();

    await screen.findByRole("menuitem", { name: "Open for bookings" });
    expect(screen.queryByRole("menuitem", { name: "Delete event" })).toBeNull();
  });

  it("opens a draft event for bookings", async () => {
    const event = eventFixture({ status: "draft" });
    renderWithRouter(<EventActionsMenu event={event} />);

    fireEvent.click(await readyItem("Open for bookings"));

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
    expect(open.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("closes an open event", async () => {
    const event = eventFixture({ status: "open" });
    renderWithRouter(<EventActionsMenu event={event} />);

    await openMenu();
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Close bookings" })
    );

    await waitFor(() => {
      expect(close).toHaveBeenCalled();
    });
    expect(close.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("reopens a closed event", async () => {
    renderWithRouter(
      <EventActionsMenu event={eventFixture({ status: "closed" })} />
    );

    await openMenu();
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Reopen bookings" })
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
  });

  it("asks first when the event has no teams or hosts yet", async () => {
    setup.teams = [];
    setup.members = [];
    renderWithRouter(
      <EventActionsMenu event={eventFixture({ status: "draft" })} />
    );

    fireEvent.click(await readyItem("Open for bookings"));

    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("No teams yet");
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
      <EventActionsMenu event={eventFixture({ status: "draft" })} />
    );

    fireEvent.click(await readyItem("Open for bookings"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).not.toContain("No teams yet");
    fireEvent.click(screen.getByRole("button", { name: "Keep setting up" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(open).not.toHaveBeenCalled();
  });

  it("asks before deleting", async () => {
    renderWithRouter(<EventActionsMenu event={eventFixture()} />);

    await openMenu();
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Delete event" })
    );

    await screen.findByRole("alertdialog", {
      name: "Delete Robotics Society Recruitment?",
    });
    expect(remove).not.toHaveBeenCalled();
  });
});
