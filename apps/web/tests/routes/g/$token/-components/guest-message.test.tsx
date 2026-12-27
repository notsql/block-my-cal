import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GuestBookingLoader } from "@/routes/g/$token/-components/guest-booking-loader";
import type { GuestBooking } from "@/routes/g/$token/-components/guest-booking-types";
import { createQueryClient } from "@/utils/query-client";

import {
  calls,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  getMessage,
  queryMessage,
} from "../../../../components/booking/message-queries";
import {
  publicEventFixture,
  SLUG,
} from "../../../../components/booking/public-event-fixture";
import { follows } from "../../../../components/booking/question-queries";
import { renderWithRouter } from "../../../../render-with-router";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => "Asia/Singapore",
}));

const MESSAGE = "Welcome!\nRead https://example.com/faq first.";
const MARKDOWN = "**Welcome!**\nRead [our FAQ](https://example.com/faq) first.";
const TEN = new Date("2027-01-09T02:00:00Z");
const TEN_LABEL = "Sat 09/01, 10:00 to 10:30";
const FIRST_CHOICE = "Choose your times";
const CHOSEN = "We have your times";

const eventWith = (overrides: Parameters<typeof publicEventFixture>[0] = {}) =>
  publicEventFixture({
    access: "invite_only",
    formMessage: MESSAGE,
    teams: [],
    ...overrides,
  });

const bookingWith = (overrides: Partial<GuestBooking> = {}): GuestBooking => ({
  answers: [],
  email: "grace@example.com",
  event: eventWith(),
  eventName: "Robotics Society Recruitment",
  meeting: null,
  name: "Grace Hopper",
  publicSlug: SLUG,
  slotStarts: [],
  status: "invited",
  teamIds: [],
  ...overrides,
});

const MEETING = {
  endsAt: new Date("2027-01-09T02:30:00Z"),
  format: "online",
  meetUrl: null,
  onOrganiserCalendar: false,
  roomName: null,
  startsAt: TEN,
} as const;

const atHeading = async (name: string) =>
  await screen.findByRole("heading", { name });

// An invited guest's page, which their booking or its event can then change under.
const renderInvited = async (overrides: Partial<GuestBooking> = {}) => {
  calls.getMine.mockResolvedValue(bookingWith(overrides));
  const queryClient = createQueryClient();
  renderWithRouter(<GuestBookingLoader token="tok_abc" />, "/", queryClient);
  await atHeading(FIRST_CHOICE);

  return async (changed: Partial<GuestBooking>) => {
    calls.getMine.mockResolvedValue(bookingWith(changed));
    await act(async () => {
      await queryClient.invalidateQueries();
    });
  };
};

describe("the organiser's thank-you message", () => {
  const THANKS = "**Thank you!**\nRead [our FAQ](https://example.com/faq).";
  const SHOWN = "Thank you!\nRead our FAQ.";

  const renderStatus = async (
    heading: string,
    overrides: Partial<GuestBooking>
  ) => {
    resetCalls();
    calls.slots.mockResolvedValue([TEN]);
    calls.getMine.mockResolvedValue(
      bookingWith({
        event: eventWith({ thankYouMessage: THANKS }),
        ...overrides,
      })
    );
    renderWithRouter(
      <GuestBookingLoader token="tok_abc" />,
      "/",
      createQueryClient()
    );
    await atHeading(heading);
  };

  it.each(["submitted", "drafted"] as const)(
    "is what a %s guest reads first",
    async (status) => {
      await renderStatus(CHOSEN, { slotStarts: [TEN], status });

      const message = getMessage(SHOWN);
      expect(
        follows(message, screen.getByRole("heading", { name: CHOSEN }))
      ).toBe(true);
      within(message).getByRole("link", { name: "our FAQ" });
    }
  );

  it("is not shown before the guest has booked", async () => {
    await renderStatus(FIRST_CHOICE, {});

    expect(queryMessage(SHOWN)).toBeNull();
  });
});

describe("the organiser's message on an invited guest's page", () => {
  beforeEach(() => {
    resetCalls();
    calls.slots.mockResolvedValue([TEN]);
  });

  it("comes between the event's name and the form", async () => {
    await renderInvited({ name: "" });

    const message = getMessage(MESSAGE);
    expect(follows(screen.getByRole("heading", { level: 1 }), message)).toBe(
      true
    );
    expect(
      follows(message, screen.getByRole("textbox", { name: "Your name" }))
    ).toBe(true);
    screen.getByRole("link", { name: "https://example.com/faq" });
  });

  it("is formatted", async () => {
    await renderInvited({ event: eventWith({ formMessage: MARKDOWN }) });

    const message = getMessage("Welcome!\nRead our FAQ first.");
    expect(within(message).getByRole("strong").textContent).toBe("Welcome!");
    expect(
      within(message)
        .getByRole("link", { name: "our FAQ" })
        .getAttribute("href")
    ).toBe("https://example.com/faq");
  });

  it("is gone once they have booked, and when changing their times", async () => {
    await renderInvited();
    getMessage(MESSAGE);
    fireEvent.click(await screen.findByRole("button", { name: TEN_LABEL }));
    calls.getMine.mockResolvedValue(
      bookingWith({ slotStarts: [TEN], status: "submitted" })
    );

    fireEvent.click(screen.getByRole("button", { name: "Save times" }));

    await atHeading(CHOSEN);
    expect(queryMessage(MESSAGE)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Change times" }));
    await atHeading("Change your times");
    expect(queryMessage(MESSAGE)).toBeNull();
  });

  it.each<[string, string, Partial<GuestBooking>]>([
    [
      "no meeting fitted",
      "Choose new times",
      { slotStarts: [TEN], status: "unassigned" },
    ],
    [
      "their meeting is sent",
      "Your meeting is ready",
      { meeting: MEETING, status: "sent" },
    ],
    [
      "they have accepted it",
      "You're confirmed",
      { meeting: MEETING, status: "accepted" },
    ],
    [
      "they have cancelled",
      "Your booking is cancelled",
      { status: "cancelled" },
    ],
    [
      "choices are closed",
      "Choices are closed",
      { event: eventWith({ status: "closed" }) },
    ],
  ])("is not shown when %s", async (_case, heading, changed) => {
    const change = await renderInvited();
    getMessage(MESSAGE);

    await change(changed);

    await atHeading(heading);
    expect(queryMessage(MESSAGE)).toBeNull();
  });

  it.each([
    ["is empty", ""],
    ["is not sent by an older API", undefined],
  ])("leaves the form alone when it %s", async (_case, formMessage) => {
    const change = await renderInvited();
    getMessage(MESSAGE);

    await change({ event: eventWith({ formMessage }) });

    await waitFor(() => {
      expect(queryMessage(MESSAGE)).toBeNull();
    });
    screen.getByRole("heading", { name: FIRST_CHOICE });
  });
});
