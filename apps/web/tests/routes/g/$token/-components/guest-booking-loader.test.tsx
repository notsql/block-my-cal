import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  calls,
  refusal,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import { guestBookingFixture, openGuestPage, press } from "../guest-page";

const { toast } = vi.hoisted(() => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const EVENT_NAME = "Robotics Society Recruitment";

// A guest may come back to either address, so both explain what is wrong.
describe.each([
  ["the booking", ""],
  ["its answers", "/answers"],
])("loading %s", (_page, under) => {
  beforeEach(() => {
    resetCalls();
    toast.error.mockReset();
  });

  it("says an old link doesn't work, without a toast on top", async () => {
    calls.getMine.mockRejectedValue(refusal("NOT_FOUND", "Booking not found"));
    await openGuestPage(under);

    await screen.findByRole("heading", { name: "This link doesn't work" });
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("says when the event has gone", async () => {
    calls.getMine.mockResolvedValue(guestBookingFixture({ event: null }));
    await openGuestPage(under);

    await screen.findByRole("heading", {
      name: "This event is no longer running",
    });
  });

  it("offers a retry when the booking can't be reached", async () => {
    calls.getMine
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValue(guestBookingFixture());
    await openGuestPage(under);

    await screen.findByRole("heading", {
      name: "We couldn't load your booking",
    });
    press("Try again");

    await screen.findByRole("heading", { name: EVENT_NAME });
  });

  it("offers nothing more once the booking is cancelled", async () => {
    calls.getMine.mockResolvedValue(
      guestBookingFixture({ status: "cancelled" })
    );
    await openGuestPage(under);

    await screen.findByRole("heading", { name: "Your booking is cancelled" });
    await waitFor(() => {
      expect(screen.queryByRole("button")).toBeNull();
    });
  });
});
