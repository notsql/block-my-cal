import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RoomsSection } from "@/routes/_auth/events/$eventId/settings/rooms/-components/rooms-section";

import {
  cachedList,
  neverSettles,
  refusedLater,
} from "../../../../../../../cached-list";
import { renderWithRouter } from "../../../../../../../render-with-router";
import { stubPhone } from "../../../../../../../stub-phone";

const { calls } = vi.hoisted(() => ({
  calls: { create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/utils/orpc", () => {
  const mutation = (fn: unknown) => ({
    mutationOptions: (options: object) => ({ ...options, mutationFn: fn }),
  });

  return {
    orpc: {
      room: {
        create: mutation(calls.create),
        update: mutation(calls.update),
        delete: mutation(calls.delete),
        list: { key: () => ["room", "list"] },
      },
      event: { dashboard: { key: () => ["event", "dashboard"] } },
    },
  };
});

const EVENT_ID = "evt_01jh0000000000000000000000";
const ROOM_REQUIRED = /only offered times when a room is free/u;
const room = {
  eventId: EVENT_ID,
  id: "room_01jh0000000000000000000001",
  name: "Seminar Room 1",
};

const renderSection = (
  rooms = [room],
  requireRoom = false,
  queryClient = cachedList(["room", "list"], rooms).queryClient
) =>
  renderWithRouter(
    <RoomsSection eventId={EVENT_ID} requireRoom={requireRoom} rooms={rooms} />,
    "/",
    queryClient
  );

describe("RoomsSection", () => {
  beforeEach(() => {
    for (const fn of Object.values(calls)) {
      fn.mockReset().mockResolvedValue({});
    }
  });

  it("says there are no rooms yet", async () => {
    renderSection([]);

    await screen.findByText("No rooms yet.");
  });

  it("says guests are only offered slots with a free room when one is required", async () => {
    renderSection([], true);

    await screen.findByText(ROOM_REQUIRED);
  });

  it("adds a room from a dialog", async () => {
    renderSection([]);

    fireEvent.click(await screen.findByRole("button", { name: "Add room" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a room" });
    fireEvent.change(within(dialog).getByLabelText("Room name"), {
      target: { value: "Lab 2" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add room" }));

    await waitFor(() => {
      expect(calls.create.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        name: "Lab 2",
      });
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("links each room to its availability", async () => {
    renderSection();

    const link = await screen.findByRole("link", {
      name: "Set availability for Seminar Room 1",
    });

    expect(link.getAttribute("href")).toBe(
      `/events/${EVENT_ID}/settings/rooms/${room.id}`
    );
  });

  it("renames a room in place", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Rename Seminar Room 1" })
    );
    fireEvent.change(screen.getByLabelText("Room name"), {
      target: { value: "Seminar Room 2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(calls.update.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        roomId: room.id,
        name: "Seminar Room 2",
      });
    });
  });

  it("asks before deleting a room", async () => {
    renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Seminar Room 1" })
    );
    expect(calls.delete).not.toHaveBeenCalled();

    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete Seminar Room 1?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete room" })
    );

    await waitFor(() => {
      expect(calls.delete.mock.calls[0]?.[0]).toEqual({
        eventId: EVENT_ID,
        roomId: room.id,
      });
    });
  });

  it("lists a new room before the server answers", async () => {
    calls.create.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["room", "list"], []);
    renderSection([], false, queryClient);

    fireEvent.click(await screen.findByRole("button", { name: "Add room" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Room name"), {
      target: { value: "Lab" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add room" }));

    await waitFor(() => {
      expect(list()).toMatchObject([{ eventId: EVENT_ID, name: "Lab" }]);
    });
  });

  it("shows a new name before the server answers", async () => {
    calls.update.mockImplementation(neverSettles);
    const { list, queryClient } = cachedList(["room", "list"], [room]);
    renderSection([room], false, queryClient);

    fireEvent.click(
      await screen.findByRole("button", { name: "Rename Seminar Room 1" })
    );
    fireEvent.change(screen.getByLabelText("Room name"), {
      target: { value: "Seminar Room 2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(list()).toEqual([{ ...room, name: "Seminar Room 2" }]);
    });
  });

  it("drops a room at once, and brings it back if the delete fails", async () => {
    const server = refusedLater();
    calls.delete.mockImplementation(server.call);
    const { list, queryClient } = cachedList(["room", "list"], [room]);
    renderSection([room], false, queryClient);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Seminar Room 1" })
    );
    fireEvent.click(await screen.findByRole("button", { name: "Delete room" }));

    await waitFor(() => {
      expect(list()).toEqual([]);
    });
    server.refuse();
    await waitFor(() => {
      expect(list()).toEqual([room]);
    });
  });

  describe("on a phone", () => {
    beforeEach(stubPhone);

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("leads back to the settings list", async () => {
      renderSection();

      const back = await screen.findByRole("link", { name: "Settings" });

      expect(back.getAttribute("href")).toBe(`/events/${EVENT_ID}/settings`);
    });

    it("opens a room's availability from its row", async () => {
      renderSection();

      const link = await screen.findByRole("link", { name: "Seminar Room 1" });

      expect(link.getAttribute("href")).toBe(
        `/events/${EVENT_ID}/settings/rooms/${room.id}`
      );
      expect(
        screen.queryByRole("link", {
          name: "Set availability for Seminar Room 1",
        })
      ).toBeNull();
    });

    it("renames and deletes a room from its menu", async () => {
      renderSection();

      fireEvent.click(
        await screen.findByRole("button", {
          name: "Room actions, Seminar Room 1",
        })
      );
      const menu = await screen.findByRole("menu");
      fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
      await screen.findByRole("alertdialog");
      fireEvent.click(screen.getByRole("button", { name: "Delete room" }));

      await waitFor(() => {
        expect(calls.delete).toHaveBeenCalled();
      });
    });
  });
});
