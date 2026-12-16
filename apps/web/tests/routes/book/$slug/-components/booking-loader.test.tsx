import { ORPCError } from "@orpc/client";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookingLoader } from "@/routes/book/$slug/-components/booking-loader";
import { createQueryClient } from "@/utils/query-client";

import {
  publicEventFixture,
  SLUG,
} from "../../../../components/booking/public-event-fixture";
import { renderWithRouter } from "../../../../render-with-router";

const { getPublic, toastError } = vi.hoisted(() => ({
  getPublic: vi.fn(),
  toastError: vi.fn(),
}));

// The loaded page has its own tests; here it only needs to show up.
vi.mock("@/routes/book/$slug/-components/booking-content", () => ({
  BookingContent: ({ event }: { event: { name: string } }) => (
    <h1>{event.name}</h1>
  ),
}));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      getPublic: {
        queryOptions: ({ input }: { input: object }) => ({
          queryKey: ["event", "getPublic", input],
          queryFn: () => getPublic(input),
        }),
      },
    },
  },
}));

const renderLoader = () =>
  renderWithRouter(<BookingLoader slug={SLUG} />, "/", createQueryClient());

describe("BookingLoader", () => {
  beforeEach(() => {
    getPublic.mockReset();
    toastError.mockReset();
  });

  it("shows the event once it loads", async () => {
    getPublic.mockResolvedValue(publicEventFixture());
    renderLoader();

    await screen.findByRole("heading", {
      name: "Robotics Society Recruitment",
    });
  });

  it("says a link is wrong once, without a toast on top", async () => {
    getPublic.mockRejectedValue(
      new ORPCError("NOT_FOUND", { message: "Event not found" })
    );
    renderLoader();

    await screen.findByRole("heading", { name: "We couldn't find this event" });
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(document.title).toBe("Event not found · Block My Cal");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("says an event isn't published yet, rather than missing", async () => {
    getPublic.mockRejectedValue(
      new ORPCError("FORBIDDEN", {
        message: "[event] This event isn't published yet",
      })
    );
    renderLoader();

    await screen.findByRole("heading", {
      name: "This event isn't published yet",
    });
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(document.title).toBe("Not published yet · Block My Cal");
    expect(toastError).not.toHaveBeenCalled();
  });

  it("offers a retry when the event can't be reached", async () => {
    getPublic
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(publicEventFixture());
    renderLoader();

    await screen.findByRole("heading", { name: "We couldn't load this event" });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByRole("heading", {
      name: "Robotics Society Recruitment",
    });
  });
});
