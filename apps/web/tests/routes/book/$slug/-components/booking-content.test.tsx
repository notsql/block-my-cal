import { ORPCError } from "@orpc/client";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicEvent } from "@/components/booking/booking-types";
import { BookingContent } from "@/routes/book/$slug/-components/booking-content";
import {
  MECHANICAL,
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { renderWithRouter } from "../../../../render-with-router";

const { calls, toast } = vi.hoisted(() => ({
  calls: { slots: vi.fn(), submit: vi.fn() },
  toast: vi.fn(),
}));

vi.mock("sonner", () => ({ toast }));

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
const MONDAY = new Date("2027-01-11T03:00:00Z");
const MONDAY_TEN = new Date("2027-01-11T02:00:00Z");
const NEXT_TUESDAY = new Date("2027-01-19T02:00:00Z");
const HOW_TO_PICK = /Tap or drag across every time/u;
const ALREADY_BOOKED = /already booked/u;
const NOT_TAKING = /not taking bookings/u;
const INVITATION = /link in your invitation/u;
const TEN = "Sat 09/01, 10:00 to 10:30";
const HALF_TEN = "Sat 09/01, 10:30 to 11:00";

const renderContent = (event: PublicEvent = publicEventFixture()) =>
  renderWithRouter(
    <BookingContent event={event} localTimeZone="Asia/Singapore" />
  );

const slot = (name: string) => screen.findByRole("button", { name });
const isPressed = (button: HTMLElement) =>
  button.getAttribute("aria-pressed") === "true";

const fillDetails = () => {
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Grace Hopper" },
  });
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "grace@example.com" },
  });
};

const pickSoftware = async () => {
  fireEvent.click(await screen.findByRole("checkbox", { name: "Software" }));
};

const pickSoftwareAt10 = async () => {
  await pickSoftware();
  fireEvent.click(await slot(TEN));
};

describe("BookingContent", () => {
  beforeEach(() => {
    document.title = "";
    calls.slots.mockReset().mockResolvedValue(SLOTS);
    calls.submit.mockReset().mockResolvedValue({});
    toast.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("tells guests who sees their details", async () => {
    renderContent();

    await screen.findByText(
      "The organisers and hosts of Robotics Society Recruitment see your name, email and the times you pick, and use them only to arrange your meeting. Everything you enter here is deleted when the organiser deletes the event."
    );
  });

  it("says how long each meeting is", async () => {
    renderContent();

    await screen.findByText("30-minute meetings");
  });

  it("explains that several teams means one meeting together", async () => {
    renderContent();

    await screen.findByText(
      "Pick more than one and you meet them together, at a time they all share."
    );
  });

  it("names the event's time zone in the header", async () => {
    renderContent();

    await screen.findByText("Singapore Time");
  });

  it("explains how to pick only once there are times to pick", async () => {
    renderContent();

    await screen.findByText("Choose who you'd like to meet first.");
    expect(screen.queryByText(HOW_TO_PICK)).toBeNull();

    await pickSoftware();

    await screen.findByText(HOW_TO_PICK);
    screen.getByText("Can book");
    screen.getByText("Picked");
    screen.getByText("Unavailable");
  });

  it("says when the times shown are shared by several teams", async () => {
    renderContent();

    await pickSoftware();
    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));

    await screen.findByText(
      "Showing times when Mechanical and Software are both free."
    );
  });

  it("jumps to a later day with free times", async () => {
    calls.slots.mockResolvedValue([...SLOTS, NEXT_TUESDAY]);
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Tue 19/01, has free times"));

    await slot("Tue 19/01, 10:00 to 10:30");
  });

  it("clears every pick at once", async () => {
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));
    fireEvent.click(await slot("Clear all times"));

    await screen.findByText("Pick at least one time");
  });

  it("can undo clearing every pick", async () => {
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));
    fireEvent.click(await slot("Clear all times"));
    const [message, options] = toast.mock.calls[0] ?? [];
    expect(message).toBe("Times cleared");
    act(() => {
      options.action.onClick();
    });

    expect(isPressed(await slot(TEN))).toBe(true);
  });

  it("asks for times before the details", async () => {
    renderContent();

    await pickSoftware();
    await slot(TEN);
    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    await screen.findByText("Pick at least one time that works.");
    expect(screen.queryByText("Enter your name")).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "When are you free?" })
    );
  });

  it("says what is left before booking", async () => {
    renderContent();

    await pickSoftware();
    screen.getByText("Pick at least one time");
    fireEvent.click(await slot(TEN));

    await screen.findByText("Add your details");
    fillDetails();

    await screen.findByText("1 time on 1 day");
  });

  it("says when free times stop before the event does", async () => {
    renderContent();

    await pickSoftware();

    await screen.findByText("No free times after Sat 09/01.");
  });

  it("marks the days with picks in the day strip", async () => {
    calls.slots.mockResolvedValue([...SLOTS, NEXT_TUESDAY]);
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));

    await slot("Sat 09/01, has times you picked");
  });

  it("picks a time on every day shown, and clears it again", async () => {
    calls.slots.mockResolvedValue([SLOTS[0], MONDAY_TEN]);
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("10:00, pick every day"));

    expect(isPressed(await slot(TEN))).toBe(true);
    expect(isPressed(await slot("Mon 11/01, 10:00 to 10:30"))).toBe(true);

    fireEvent.click(await slot("10:00, clear every day"));

    expect(isPressed(await slot(TEN))).toBe(false);
  });

  it("brings the times into view after the first team, on a phone", async () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: query.includes("max-width"),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }) as unknown as MediaQueryList
    );
    const scroll = vi.fn();
    const { scrollIntoView } = Element.prototype;
    Element.prototype.scrollIntoView = scroll;
    renderContent();

    await pickSoftware();
    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));

    Element.prototype.scrollIntoView = scrollIntoView;
    expect(scroll).toHaveBeenCalledTimes(1);
  });

  it("lists the times picked, joined up, under the grid", async () => {
    calls.slots.mockResolvedValue([...SLOTS, MONDAY]);
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));
    fireEvent.click(await slot("Mon 11/01, 11:00 to 11:30"));

    const picks = await screen.findByRole("list", { name: "Your times" });
    within(picks).getByText("Sat 09/01");
    within(picks).getByText("10:00–11:00");
    within(picks).getByText("Mon 11/01");
    within(picks).getByText("11:00–11:30");
  });

  it("lists nothing until a time is picked", async () => {
    renderContent();

    await pickSoftware();
    await slot(TEN);

    expect(screen.queryByRole("list", { name: "Your times" })).toBeNull();
  });

  it("leaves out the day strip when every day fits on the page", async () => {
    renderContent();

    await pickSoftware();
    await slot(TEN);

    expect(
      screen.queryByRole("button", { name: "Sat 09/01, has free times" })
    ).toBeNull();
  });

  it("asks for a team before showing times", async () => {
    renderContent();

    await screen.findByText("Choose who you'd like to meet first.");
    expect(calls.slots).not.toHaveBeenCalled();

    await pickSoftware();

    await slot(TEN);
    expect(calls.slots).toHaveBeenCalledWith({
      slug: SLUG,
      teamIds: [SOFTWARE],
    });
  });

  it("picks the only team for the guest", async () => {
    renderContent(
      publicEventFixture({ teams: [{ id: MECHANICAL, name: "Mechanical" }] })
    );

    await slot(TEN);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(calls.slots).toHaveBeenCalledWith({
      slug: SLUG,
      teamIds: [MECHANICAL],
    });
  });

  it("stops at the event's team limit", async () => {
    renderContent(publicEventFixture({ maxTeams: 1 }));

    await screen.findByText("Choose 1 team.", { exact: false });
    await pickSoftware();

    const mechanical = screen.getByRole("checkbox", { name: "Mechanical" });
    expect(mechanical.getAttribute("aria-disabled")).toBe("true");
  });

  it("books every time picked", async () => {
    renderContent();

    await pickSoftwareAt10();
    fireEvent.click(await slot(HALF_TEN));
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

  it("picks a whole day at once, and clears it again", async () => {
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));

    expect(isPressed(await slot(TEN))).toBe(true);
    expect(isPressed(await slot(HALF_TEN))).toBe(true);

    fireEvent.click(await slot("Sat 09/01, clear"));

    expect(isPressed(await slot(TEN))).toBe(false);
  });

  it("counts the times picked", async () => {
    calls.slots.mockResolvedValue([...SLOTS, MONDAY]);
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));
    fireEvent.click(await slot("Mon 11/01, 11:00 to 11:30"));
    fillDetails();

    await screen.findByText("3 times on 2 days");
  });

  it("shows a day without free times as an empty column", async () => {
    calls.slots.mockResolvedValue([...SLOTS, MONDAY]);
    renderContent();

    await pickSoftware();
    await screen.findByRole("columnheader", { name: "Sun 10/01" });
    const sunday = await slot("Sun 10/01, 10:00 to 10:30");
    fireEvent.click(sunday);

    expect(sunday.getAttribute("aria-disabled")).toBe("true");
    expect(isPressed(sunday)).toBe(false);
  });

  it("says when a change of teams leaves picks out", async () => {
    calls.slots.mockImplementation(({ teamIds }: { teamIds: string[] }) =>
      Promise.resolve(teamIds.length > 1 ? [SLOTS[0]] : SLOTS)
    );
    renderContent();

    await pickSoftware();
    fireEvent.click(await slot("Sat 09/01, pick all"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));

    await screen.findByText(
      "1 time you picked isn't free for these teams, so it's left out."
    );
  });

  it("needs at least one time, and takes the guest to the times", async () => {
    renderContent();

    await pickSoftware();
    await slot(TEN);
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    await screen.findByText("Pick at least one time that works.");
    expect(calls.submit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "When are you free?" })
    );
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

  it("recaps the booking and moves focus to it", async () => {
    renderContent();

    await pickSoftwareAt10();
    fillDetails();
    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    const heading = await screen.findByRole("heading", {
      name: "Check your email",
    });
    screen.getByText("You picked 1 time to meet Software.");
    await waitFor(() => {
      expect(document.activeElement).toBe(heading);
    });
    expect(document.title).toBe("Booked · Block My Cal");
  });

  it("says when no times are free", async () => {
    calls.slots.mockResolvedValue([]);
    renderContent();

    await pickSoftware();

    await screen.findByText(
      "No times are free for these teams. Try choosing others."
    );
  });

  it("names time zones in words and can show the event's zone", async () => {
    renderWithRouter(
      <BookingContent
        event={publicEventFixture()}
        localTimeZone="Europe/London"
      />
    );

    await pickSoftware();
    await slot("Sat 09/01, 02:00 to 02:30");
    screen.getByText("Times are in United Kingdom Time.", { exact: false });

    fireEvent.click(
      screen.getByRole("switch", {
        name: "Show times in Singapore Standard Time",
      })
    );

    await slot(TEN);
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
