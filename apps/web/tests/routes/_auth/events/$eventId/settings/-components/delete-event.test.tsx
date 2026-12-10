import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DeleteEvent } from "@/routes/_auth/events/$eventId/settings/-components/delete-event";

import { renderWithRouter } from "../../../../../../render-with-router";
import { eventFixture } from "../../-components/event-fixture";

const { remove } = vi.hoisted(() => ({ remove: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      delete: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: remove,
        }),
      },
      list: { key: () => ["event", "list"] },
    },
  },
}));

describe("DeleteEvent", () => {
  beforeEach(() => {
    remove.mockReset().mockResolvedValue(undefined);
  });

  it("deletes only after the organiser confirms", async () => {
    const event = eventFixture();
    const { router } = renderWithRouter(<DeleteEvent event={event} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete event" })
    );
    const dialog = await screen.findByRole("alertdialog");
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete Robotics Society Recruitment",
      })
    );

    await waitFor(() => {
      expect(remove).toHaveBeenCalled();
    });
    expect(remove.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events");
    });
    expect(dialog).toBeDefined();
  });

  it("keeps the event when cancelled", async () => {
    renderWithRouter(<DeleteEvent event={eventFixture()} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete event" })
    );
    await screen.findByRole("alertdialog");
    fireEvent.click(screen.getByRole("button", { name: "Keep event" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(remove).not.toHaveBeenCalled();
  });

  it("is not offered to hosts", async () => {
    renderWithRouter(<DeleteEvent event={eventFixture({ role: "host" })} />);

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Delete event" })).toBeNull();
    });
  });
});
