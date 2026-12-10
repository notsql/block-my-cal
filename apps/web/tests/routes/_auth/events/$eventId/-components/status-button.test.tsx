import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { StatusButton } from "@/routes/_auth/events/$eventId/-components/status-button";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

const { open, close } = vi.hoisted(() => ({ open: vi.fn(), close: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      open: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: open,
        }),
      },
      close: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: close,
        }),
      },
      get: { key: () => ["event", "get"] },
      list: { key: () => ["event", "list"] },
    },
  },
}));

describe("StatusButton", () => {
  beforeEach(() => {
    open.mockReset().mockResolvedValue({});
    close.mockReset().mockResolvedValue({});
  });

  it("opens a draft event for bookings", async () => {
    const event = eventFixture({ status: "draft" });
    renderWithRouter(<StatusButton event={event} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Open for bookings" })
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
    expect(open.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("closes an open event", async () => {
    const event = eventFixture({ status: "open" });
    renderWithRouter(<StatusButton event={event} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Close bookings" })
    );

    await waitFor(() => {
      expect(close).toHaveBeenCalled();
    });
    expect(close.mock.calls[0]?.[0]).toEqual({ eventId: event.id });
  });

  it("reopens a closed event", async () => {
    renderWithRouter(
      <StatusButton event={eventFixture({ status: "closed" })} />
    );

    fireEvent.click(
      await screen.findByRole("button", { name: "Reopen bookings" })
    );

    await waitFor(() => {
      expect(open).toHaveBeenCalled();
    });
  });
});
