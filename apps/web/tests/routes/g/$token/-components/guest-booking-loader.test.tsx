import { ORPCError } from "@orpc/client";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GuestBookingLoader } from "@/routes/g/$token/-components/guest-booking-loader";
import { createQueryClient } from "@/utils/query-client";

import {
  publicEventFixture,
  SLUG,
} from "../../../../components/booking/public-event-fixture";
import { renderWithRouter } from "../../../../render-with-router";

const { getMine, toastError } = vi.hoisted(() => ({
  getMine: vi.fn(),
  toastError: vi.fn(),
}));

// The loaded page has its own tests; here it only needs to show up.
vi.mock("@/routes/g/$token/-components/guest-booking-view", () => ({
  GuestBookingView: (props: { booking: { name: string } }) => (
    <h1>{props.booking.name}</h1>
  ),
}));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    guestBooking: {
      getMine: {
        queryOptions: ({ input }: { input: object }) => ({
          queryKey: ["guestBooking", "getMine", input],
          queryFn: () => getMine(input),
        }),
      },
    },
  },
}));

// The booking arrives with its event, in one call.
const booking = () => ({
  name: "Grace Hopper",
  publicSlug: SLUG,
  event: publicEventFixture(),
});

const renderLoader = () =>
  renderWithRouter(
    <GuestBookingLoader token="tok_abc" />,
    "/",
    createQueryClient()
  );

describe("GuestBookingLoader", () => {
  beforeEach(() => {
    getMine.mockReset().mockResolvedValue(booking());
    toastError.mockReset();
  });

  it("shows the booking once it loads", async () => {
    renderLoader();

    await screen.findByRole("heading", { name: "Grace Hopper" });
  });

  it("says an old link doesn't work, without a toast on top", async () => {
    getMine.mockRejectedValue(
      new ORPCError("NOT_FOUND", { message: "Booking not found" })
    );
    renderLoader();

    await screen.findByRole("heading", { name: "This link doesn't work" });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("says when the event has gone", async () => {
    getMine.mockResolvedValue({ ...booking(), event: null });
    renderLoader();

    await screen.findByRole("heading", {
      name: "This event is no longer running",
    });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("offers a retry when the booking can't be reached", async () => {
    getMine
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(booking());
    renderLoader();

    await screen.findByRole("heading", {
      name: "We couldn't load your booking",
    });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByRole("heading", { name: "Grace Hopper" });
  });
});
