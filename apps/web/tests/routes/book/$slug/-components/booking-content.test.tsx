import { ORPCError } from "@orpc/client";
import { QueryClient } from "@tanstack/react-query";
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
  EVENT_DETAILS,
  factTexts,
  queryFacts,
  YOUR_MEETING,
} from "../../../../components/booking/fact-queries";
import {
  calls,
  NEW_TOKEN,
  resetCalls,
} from "../../../../components/booking/guest-orpc-mock";
import {
  MECHANICAL,
  publicEventFixture,
  SLUG,
  SOFTWARE,
} from "../../../../components/booking/public-event-fixture";
import { renderWithRouter } from "../../../../render-with-router";
import { stubPhone } from "../../../../stub-phone";
import { fakeSidewaysScroll, slidePages } from "../../../../swipe";

// Whichever kind of toast it is.
const { toast } = vi.hoisted(() => {
  const say = vi.fn();

  return { toast: Object.assign(say, { success: say }) };
});

vi.mock("sonner", () => ({ toast }));

vi.mock(
  "@/utils/orpc",
  async () =>
    (await import("../../../../components/booking/guest-orpc-mock")).orpcMock
);

const SLOTS = [
  new Date("2027-01-09T02:00:00Z"),
  new Date("2027-01-09T02:30:00Z"),
];
const MONDAY = new Date("2027-01-11T03:00:00Z");
const MONDAY_TEN = new Date("2027-01-11T02:00:00Z");
const NEXT_TUESDAY = new Date("2027-01-19T02:00:00Z");
const FEBRUARY = new Date("2027-02-02T02:00:00Z");
const HOW_TO_PICK =
  "Tap or drag across every time you could make, or tap a date to pick its whole day. The more you pick, the sooner we can find you a meeting.";
const DATE_RANGE = /^\d{2}\/\d{2} – \d{2}\/\d{2}$/u;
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

const next = () => {
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
};

const back = () => {
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
};

// From the times, through the review.
const book = async () => {
  next();
  fireEvent.click(await screen.findByRole("button", { name: "Book" }));
};

// Details given, on to choosing who to meet.
const toTeams = async () => {
  await screen.findByLabelText("Name");
  fillDetails();
  next();
  await screen.findByRole("heading", { name: "Who would you like to meet?" });
};

const pickSoftware = async () => {
  await toTeams();
  fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));
  next();
  await screen.findByRole("heading", { name: "When are you free?" });
};

const pickSoftwareAt10 = async () => {
  await pickSoftware();
  fireEvent.click(await slot(TEN));
};

const NO_TEAMS = publicEventFixture({ teams: [] });

describe("BookingContent", () => {
  beforeEach(() => {
    resetCalls();
    calls.slots.mockResolvedValue(SLOTS);
    toast.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts with the guest's details", async () => {
    renderContent();

    await screen.findByRole("heading", { name: "Your details" });
    screen.getByLabelText("Email");
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
  });

  it("shows how far along the booking is", async () => {
    renderContent();

    const steps = await screen.findByRole("list", { name: "Steps" });
    const items = within(steps).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Details",
      "Who",
      "Times",
      "Review",
    ]);
    expect(items[0]?.getAttribute("aria-current")).toBe("step");

    await toTeams();

    expect(items[1]?.getAttribute("aria-current")).toBe("step");
  });

  it("needs a name and email before moving on", async () => {
    renderContent();

    await screen.findByLabelText("Name");
    next();

    await screen.findByText("Enter your name");
    screen.getByRole("heading", { name: "Your details" });
  });

  it("needs a team before the times", async () => {
    renderContent();

    await toTeams();
    next();

    await screen.findByText("Choose who you'd like to meet.");
    expect(calls.slots).not.toHaveBeenCalled();
  });

  it("explains how to pick", async () => {
    renderContent();

    await pickSoftware();

    await screen.findByText(HOW_TO_PICK);
    screen.getByText("Can book");
    screen.getByText("Picked");
    screen.getByText("Unavailable");
  });

  it("moves focus to each step's heading", async () => {
    renderContent();

    await toTeams();

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: "Who would you like to meet?" })
      );
    });
  });

  it("keeps the details, teams and times when going back", async () => {
    renderContent();

    await pickSoftwareAt10();
    back();
    await screen.findByRole("heading", { name: "Who would you like to meet?" });
    expect(
      screen
        .getByRole("checkbox", { name: "Software" })
        .getAttribute("aria-checked")
    ).toBe("true");
    back();

    const name = await screen.findByLabelText("Name");
    expect(name).toHaveProperty("value", "Grace Hopper");
    next();
    await screen.findByRole("heading", { name: "Who would you like to meet?" });
    next();

    expect(isPressed(await slot(TEN))).toBe(true);
  });

  it("says what is left before booking", async () => {
    renderContent();

    await pickSoftware();
    await slot(TEN);
    screen.getByText("Pick at least one time");
    fireEvent.click(await slot(TEN));

    await screen.findByText("1 time on 1 day");
  });

  it("asks for a team before fetching times", async () => {
    renderContent();

    await toTeams();
    expect(calls.slots).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));
    next();

    await slot(TEN);
    expect(calls.slots).toHaveBeenCalledWith({
      slug: SLUG,
      teamIds: [SOFTWARE],
    });
  });

  it("skips choosing when there is one team", async () => {
    renderContent(
      publicEventFixture({ teams: [{ id: MECHANICAL, name: "Mechanical" }] })
    );

    await screen.findByLabelText("Name");
    fillDetails();
    next();

    await slot(TEN);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(calls.slots).toHaveBeenCalledWith({
      slug: SLUG,
      teamIds: [MECHANICAL],
    });
  });

  it("fetches the times while the guest gives their details", async () => {
    renderContent(
      publicEventFixture({ teams: [{ id: MECHANICAL, name: "Mechanical" }] })
    );

    await screen.findByLabelText("Name");

    await waitFor(() => {
      expect(calls.slots).toHaveBeenCalled();
    });
  });

  it("books any host when the event has no teams", async () => {
    renderContent(NO_TEAMS);

    await screen.findByLabelText("Name");
    expect(screen.queryByText("Who")).toBeNull();
    fillDetails();
    next();
    fireEvent.click(await slot(TEN));
    await book();

    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toEqual({
        slug: SLUG,
        name: "Grace Hopper",
        email: "grace@example.com",
        teamIds: [],
        slotStarts: [SLOTS[0]],
        answers: [],
      });
    });
  });

  describe.each(["immediate", "bulk"] as const)("in %s mode", (mode) => {
    it.each([false, true])(
      "takes no bookings after the deadline, whatever booked guests can change (%s)",
      async (allowLateChanges) => {
        renderContent(
          publicEventFixture({
            allowLateChanges,
            bulkDeadline: new Date("2020-01-20T10:00:00Z"),
            mode,
          })
        );

        await screen.findByText("This event is not taking bookings");
        screen.getByText("The deadline for choices has passed.");
        expect(screen.queryByLabelText("Name")).toBeNull();
        expect(calls.slots).not.toHaveBeenCalled();
      }
    );
  });

  it("sends a guest whose email has booked back to their details", async () => {
    calls.submit.mockRejectedValueOnce(
      new ORPCError("CONFLICT", {
        message:
          "[guestBooking] This email has already booked; use the link we sent to it",
      })
    );
    renderContent();

    await pickSoftwareAt10();
    await book();

    await screen.findByText(ALREADY_BOOKED);
    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");

    fireEvent.change(email, { target: { value: "ada@example.com" } });
    next();
    await screen.findByRole("heading", { name: "Who would you like to meet?" });
    next();
    await screen.findByRole("heading", { name: "When are you free?" });
    await book();

    await waitFor(() => {
      expect(calls.submit).toHaveBeenCalledTimes(2);
    });
    expect(calls.submit.mock.calls[1]?.[0]).toMatchObject({
      email: "ada@example.com",
      slotStarts: [SLOTS[0]],
    });
  });

  it("tells guests who sees their details", async () => {
    renderContent();

    await screen.findByText(
      "The organisers and hosts of Robotics Society Recruitment see your name, email and the times you pick, and use them only to arrange your meeting. Everything you enter here is deleted when the organiser deletes the event."
    );
    const policy = screen.getByRole("link", { name: "privacy policy" });

    expect(policy.getAttribute("href")).toBe("/privacy");
  });

  it("explains that several teams means one meeting together", async () => {
    renderContent();

    await toTeams();
    await screen.findByText(
      "Pick more than one and you meet them together, at a time they all share."
    );
  });

  it("says when the times shown are shared by several teams", async () => {
    renderContent();

    await toTeams();
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Mechanical" }));
    next();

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

  describe.each(["wide", "phone"])("paging on a %s screen", (size) => {
    let layout: ReturnType<typeof fakeSidewaysScroll>;

    beforeEach(() => {
      layout = fakeSidewaysScroll(390);

      if (size === "phone") {
        stubPhone();
      }
    });

    afterEach(() => {
      layout.restore();
    });

    it("moves seven days at a time under the month's name, without the dates", async () => {
      calls.slots.mockResolvedValue([...SLOTS, NEXT_TUESDAY, FEBRUARY]);
      renderContent();
      await pickSoftware();
      await slot(TEN);
      const headings = () =>
        screen
          .getAllByRole("columnheader")
          .map((heading) => heading.textContent);

      expect(headings()).toEqual([
        "Time",
        "Sat 9",
        "Sun 10",
        "Mon 11",
        "Tue 12",
        "Wed 13",
        "Thu 14",
        "Fri 15",
      ]);
      // Finding one by text also means there is no second copy.
      screen.getByText("January 2027");
      expect(screen.queryByText(DATE_RANGE)).toBeNull();

      const nextDays = screen.getByRole("button", { name: "Next days" });
      fireEvent.click(nextDays);
      expect(headings()[1]).toBe("Sat 16");
      fireEvent.click(nextDays);
      fireEvent.click(nextDays);

      expect(headings()).toEqual([
        "Time",
        "Sat 30",
        "Sun 31",
        "Mon 1",
        "Tue 2",
      ]);
      screen.getByText("January – February 2027");
      expect(screen.queryByText(DATE_RANGE)).toBeNull();
      expect(nextDays.hasAttribute("disabled")).toBe(true);

      fireEvent.click(screen.getByRole("button", { name: "Previous days" }));
      expect(headings()[1]).toBe("Sat 23");
    });
  });

  describe("the week's days on a phone", () => {
    let layout: ReturnType<typeof fakeSidewaysScroll>;
    const dayRow = () => screen.getByRole("group", { name: "Days" });
    const dayNames = () =>
      within(dayRow())
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label"));

    beforeEach(() => {
      stubPhone();
      layout = fakeSidewaysScroll(390);
      calls.slots.mockResolvedValue([...SLOTS, MONDAY, NEXT_TUESDAY]);
    });

    afterEach(() => {
      layout.restore();
    });

    it("say which have free times and which have picks, in place of the strip", async () => {
      renderContent();
      await pickSoftware();
      await slot("Show Sat 09/01, has free times");

      expect(dayNames()).toEqual([
        "Show Sat 09/01, has free times",
        "Show Sun 10/01, no free times",
        "Show Mon 11/01, has free times",
        "Show Tue 12/01, no free times",
        "Show Wed 13/01, no free times",
        "Show Thu 14/01, no free times",
        "Show Fri 15/01, no free times",
      ]);
      expect(
        screen.queryByRole("button", { name: "Sat 09/01, has free times" })
      ).toBeNull();

      fireEvent.click(await slot(TEN));

      expect(dayNames().slice(0, 3)).toEqual([
        "Show Sat 09/01, has times you picked",
        "Show Sun 10/01, no free times",
        "Show Mon 11/01, has free times",
      ]);
    });

    it("can all be shown, free times or not", async () => {
      renderContent();
      await pickSoftware();

      const sunday = await slot("Show Sun 10/01, no free times");

      expect(sunday.hasAttribute("disabled")).toBe(false);
      expect(sunday.getAttribute("aria-disabled")).not.toBe("true");
    });

    it("slide to the next week and back, keeping the picks", async () => {
      renderContent();
      await pickSoftware();
      await slot("Show Sat 09/01, has free times");
      fireEvent.click(await slot(TEN));

      slidePages(dayRow(), 1);
      expect(dayNames()).toEqual([
        "Show Sat 16/01, no free times",
        "Show Sun 17/01, no free times",
        "Show Mon 18/01, no free times",
        "Show Tue 19/01, has free times",
      ]);

      slidePages(dayRow(), -1);
      expect(dayNames()[0]).toBe("Show Sat 09/01, has times you picked");
      expect(isPressed(await slot(TEN))).toBe(true);
    });
  });

  it("stops at the event's team limit", async () => {
    renderContent(publicEventFixture({ maxTeams: 1 }));

    await toTeams();
    screen.getByText("Choose 1 team.", { exact: false });
    fireEvent.click(screen.getByRole("checkbox", { name: "Software" }));

    const mechanical = screen.getByRole("checkbox", { name: "Mechanical" });
    expect(mechanical.getAttribute("aria-disabled")).toBe("true");
  });

  it("books every time picked", async () => {
    renderContent();

    await pickSoftwareAt10();
    fireEvent.click(await slot(HALF_TEN));
    await book();

    await waitFor(() => {
      expect(calls.submit.mock.calls[0]?.[0]).toEqual({
        slug: SLUG,
        name: "Grace Hopper",
        email: "grace@example.com",
        teamIds: [SOFTWARE],
        slotStarts: SLOTS,
        answers: [],
      });
    });
  });

  it("goes to the guest's own page once booked, which takes this one's place", async () => {
    const { router } = renderContent();

    await pickSoftwareAt10();
    await book();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(`/g/${NEW_TOKEN}`);
    });
    expect(router.history.length).toBe(1);
    expect(toast).toHaveBeenCalledOnce();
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

    await screen.findByText("3 times on 2 days");
  });

  it("shows a day without free times as an empty column", async () => {
    calls.slots.mockResolvedValue([...SLOTS, MONDAY]);
    renderContent();

    await pickSoftware();
    const heading = await screen.findByRole("columnheader", { name: "Sun 10" });
    expect(within(heading).queryByRole("button")).toBeNull();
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
    back();
    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Mechanical" })
    );
    next();

    await screen.findByText(
      "1 time you picked isn't free for these teams, so it's left out."
    );
  });

  it("needs at least one time, and takes the guest to the times", async () => {
    renderContent();

    await pickSoftware();
    await slot(TEN);
    next();

    await screen.findByText("Pick at least one time that works.");
    expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "When are you free?" })
    );
  });

  it("says when no times are free", async () => {
    calls.slots.mockResolvedValue([]);
    renderContent();

    await pickSoftware();

    await screen.findByText(
      "No times are free for these teams. Try choosing others."
    );
  });

  describe("when no interviewer is free", () => {
    const NOBODY_FREE =
      "No interviewers are free for these teams yet. Pick every time you could make and the organiser will find you a meeting, or try other teams.";
    const NO_TIMES = "No times are free for these teams. Try choosing others.";

    const addMechanical = async () => {
      back();
      fireEvent.click(
        await screen.findByRole("checkbox", { name: "Mechanical" })
      );
      next();
    };

    it("offers every time the event allows, and books those picked", async () => {
      calls.slots.mockResolvedValue([]);
      calls.openSlots.mockResolvedValue(SLOTS);
      renderContent();

      await pickSoftware();
      await screen.findByText(NOBODY_FREE);
      expect(calls.openSlots.mock.calls).toEqual([
        [{ slug: SLUG, teamIds: [SOFTWARE] }],
      ]);
      screen.getByText("Can pick");
      expect(screen.queryByText("Can book")).toBeNull();
      expect(screen.queryByText(NO_TIMES)).toBeNull();
      expect(screen.queryByText("No free times", { exact: false })).toBeNull();

      fireEvent.click(await slot(TEN));
      await book();

      await waitFor(() => {
        expect(calls.submit.mock.calls[0]?.[0]).toMatchObject({
          slotStarts: [SLOTS[0]],
          teamIds: [SOFTWARE],
        });
      });
    });

    it("keeps earlier picks when a change of teams leaves nobody free", async () => {
      calls.slots.mockImplementation(({ teamIds }: { teamIds: string[] }) =>
        Promise.resolve(teamIds.length > 1 ? [] : SLOTS)
      );
      calls.openSlots.mockResolvedValue([...SLOTS, MONDAY_TEN]);
      renderContent();

      await pickSoftwareAt10();
      expect(calls.openSlots).not.toHaveBeenCalled();
      await addMechanical();

      await screen.findByText(NOBODY_FREE);
      expect(isPressed(await slot(TEN))).toBe(true);
      expect(isPressed(await slot(HALF_TEN))).toBe(false);
      expect(
        screen.queryByText("Showing times when", { exact: false })
      ).toBeNull();
    });

    it("keeps loading until the event's times have answered", async () => {
      const free = Promise.withResolvers<Date[]>();
      const open = Promise.withResolvers<Date[]>();
      calls.slots.mockReturnValue(free.promise);
      calls.openSlots.mockReturnValue(open.promise);
      renderContent();

      await pickSoftware();
      await waitFor(() => {
        expect(calls.slots).toHaveBeenCalled();
      });
      expect(calls.openSlots).not.toHaveBeenCalled();

      await act(async () => {
        free.resolve([]);
        await free.promise;
      });
      await waitFor(() => {
        expect(calls.openSlots).toHaveBeenCalledOnce();
      });
      expect(document.querySelector("[data-slot=skeleton]")).not.toBeNull();
      expect(screen.queryByText(NO_TIMES)).toBeNull();

      open.resolve(SLOTS);

      await slot(TEN);
      expect(document.querySelector("[data-slot=skeleton]")).toBeNull();
    });

    // A server deployed before this page does not have the procedure.
    it("says no times are free when the event's times cannot be had", async () => {
      calls.slots.mockResolvedValue([]);
      calls.openSlots.mockRejectedValue(
        new ORPCError("NOT_FOUND", { message: "Not Found" })
      );
      renderWithRouter(
        <BookingContent
          event={publicEventFixture()}
          localTimeZone="Asia/Singapore"
        />,
        "/",
        // The failure shows at once, not after retries.
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      );

      await pickSoftware();

      await screen.findByText(NO_TIMES);
      expect(calls.openSlots).toHaveBeenCalled();
      expect(screen.queryByText("Not Found")).toBeNull();
    });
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
    expect(factTexts(YOUR_MEETING)).toContain("Times in United Kingdom Time");

    fireEvent.click(
      screen.getByRole("switch", {
        name: "Show times in Singapore Standard Time",
      })
    );

    await slot(TEN);
    expect(factTexts(YOUR_MEETING)).toContain(
      "Times in Singapore Standard Time"
    );
  });

  it.each([
    ["closed", publicEventFixture({ status: "closed" }), NOT_TAKING],
    ["invite-only", publicEventFixture({ access: "invite_only" }), INVITATION],
  ])("explains a %s event", async (_case, event, message) => {
    renderContent(event);

    await screen.findByText(message);
    expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
    expect(queryFacts(EVENT_DETAILS)).toBeNull();
  });
});
