import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BookingLink } from "@/routes/_auth/events/$eventId/-components/booking-link";

import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

describe("BookingLink", () => {
  it("copies the public booking link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const url = `${window.location.origin}/book/robotics-2027`;
    renderWithRouter(<BookingLink event={eventFixture({ access: "open" })} />);

    await screen.findByText(url);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(url);
    });
  });

  it("explains personal links when only invited guests can book", async () => {
    renderWithRouter(
      <BookingLink event={eventFixture({ access: "invite_only" })} />
    );

    await screen.findByText(
      "Each guest you invite gets their own link by email."
    );
    expect(screen.queryByRole("button", { name: "Copy link" })).toBeNull();
  });

  it("says the link only works once the event is open", async () => {
    renderWithRouter(
      <BookingLink event={eventFixture({ access: "open", status: "draft" })} />
    );

    await screen.findByText("Works once you open bookings.");
  });

  it("drops the note once the event is open", async () => {
    renderWithRouter(
      <BookingLink event={eventFixture({ access: "open", status: "open" })} />
    );

    await screen.findByRole("button", { name: "Copy link" });
    expect(screen.queryByText("Works once you open bookings.")).toBeNull();
  });
});
