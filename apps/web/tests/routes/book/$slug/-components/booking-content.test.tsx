import { ORPCError } from "@orpc/client";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicEvent } from "@/components/booking/booking-types";
import { BookingContent } from "@/routes/book/$slug/-components/booking-content";
import {
  MECHANICAL,
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { renderWithRouter } from "../../../../render-with-router";

const { calls } = vi.hoisted(() => ({
  calls: { slots: vi.fn(), submit: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    guestSlot: {
      list: {
        queryOptions: ({ input }: { input: object }) => ({
          queryKey: ["guestSlot", "list", input],
          queryFn: () => calls.slots(input),
        }),
      },
    },
    guestBooking: {
      submit: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: calls.submit,
        }),
      },
    },
  },
}));

const SLOTS = [
  new Date("2027-01-09T02:00:00Z"),
  new Date("2027-01-09T02:30:00Z"),
];
const ALREADY_BOOKED = /already booked/u;
const NOT_TAKING = /not taking bookings/u;
const INVITATION = /link in your invitation/u;

const renderContent = (event: PublicEvent = publicEventFixture()) =>
  renderWithRouter(
    <BookingContent event={event} localTimeZone="Asia/Singapore" />
  );

const dayGroup = (name: string) => screen.findByRole("group", { name });

const fillDetails = () => {
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Grace Hopper" },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "grace@example.com" },
  });
};

const pickSoftwareAt10 = async () => {
  fireEvent.click(await screen.findByRole("checkbox", { name: "Software" }));
  fireEvent.click(
    within(await dayGroup("Sat 09/01")).getByRole("button", { name: "10:00" })
  );
};

describe("BookingContent", () => {
  beforeEach(() => {
    calls.slots.mockReset().mockResolvedValue(SLOTS);
    calls.submit.mockReset().mockResolvedValue({});
  });

  it("tells guests who sees their details", async () => {
    renderContent();

    await screen.findByText(
      "The organisers and hosts of Robotics Society Recruitment see your name, email and the times you pick, and use them only to arrange your meeting. Everything you enter here is deleted when the organiser deletes the event."
    );
  });

  it("asks for a team before showing times", async () => {
    renderContent();

    await screen.findByText("Choose who you'd like to meet first.");
    expect(calls.slots).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));

    await dayGroup("Sat 09/01");
    expect(calls.slots).toHaveBeenCalledWith({
      slug: SLUG,
      teamIds: [SOFTWARE],
    });
  });

  it("picks the only team for the guest", async () => {
    renderContent(
      publicEventFixture({ teams: [{ id: MECHANICAL, name: "Mechanical" }] })
    );

    await dayGroup("Sat 09/01");
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(calls.slots).toHaveBeenCalledWith({
      slug: SLUG,
      teamIds: [MECHANICAL],
    });
  });

  it("stops at the event's team limit", async () => {
    renderContent(publicEventFixture({ maxTeams: 1 }));

    await screen.findByText("Choose 1 team.");
    fireEvent.click(await screen.findByRole("checkbox", { name: "Software" }));

    const mechanical = screen.getByRole("checkbox", { name: "Mechanical" });
    expect(mechanical.getAttribute("aria-disabled")).toBe("true");
  });

  it("books every time picked", async () => {
    renderContent();

    await pickSoftwareAt10();
    fireEvent.click(
      within(await dayGroup("Sat 09/01")).getByRole("button", {
        name: "10:30",
      })
    );
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toEqual({
        slug: SLUG,
        name: "Grace Hopper",
        email: "grace@example.com",
        teamIds: [SOFTWARE],
        slotStarts: SLOTS,
      });
    });
    await screen.findByRole("heading", { name: "Check your email" });
    screen.getByText("grace@example.com");
  });

  it("needs at least one time", async () => {
    renderContent();

    fireEvent.click(await screen.findByRole("checkbox", { name: "Software" }));
    await dayGroup("Sat 09/01");
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    await screen.findByText("Pick at least one time that works.");
    expect(calls.submit).not.toHaveBeenCalled();
  });

  it("says when an email has already booked", async () => {
    calls.submit.mockRejectedValue(
      new ORPCError("CONFLICT", {
        message:
          "[guestBooking] This email has already booked; use the link we sent to it",
      })
    );
    renderContent();

    await pickSoftwareAt10();
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    await screen.findByText(ALREADY_BOOKED);
  });

  it("says when no times are free", async () => {
    calls.slots.mockResolvedValue([]);
    renderContent();

    fireEvent.click(await screen.findByRole("checkbox", { name: "Software" }));

    await screen.findByText(
      "No times are free for these teams. Try choosing others."
    );
  });

  it("can show times in the event's zone", async () => {
    renderWithRouter(
      <BookingContent
        event={publicEventFixture()}
        localTimeZone="Europe/London"
      />
    );

    fireEvent.click(await screen.findByRole("checkbox", { name: "Software" }));
    within(await dayGroup("Sat 09/01")).getByRole("button", { name: "02:00" });

    fireEvent.click(
      screen.getByRole("switch", { name: "Show times in Asia/Singapore" })
    );

    within(await dayGroup("Sat 09/01")).getByRole("button", { name: "10:00" });
  });

  it.each([
    ["closed", publicEventFixture({ status: "closed" }), NOT_TAKING],
    ["invite-only", publicEventFixture({ access: "invite_only" }), INVITATION],
  ])("explains a %s event", async (_case, event, message) => {
    renderContent(event);

    await screen.findByText(message);
    expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
  });
});
