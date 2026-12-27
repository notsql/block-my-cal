import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateEventForm } from "@/routes/_auth/events/new/-components/create-event-form";

import {
  enabledMonths,
  firstWeekday,
  years,
} from "../../../../../calendar-lists";
import { follows } from "../../../../../components/booking/question-queries";
import {
  CLEAR,
  CLOSES,
  clearClosingDate,
  closingDate,
  isTimeDisabled,
  LATE_CHANGES,
  LATE_CHANGES_HELP,
  MANUALLY,
  queryClear,
  queryLateChanges,
} from "../../../../../components/event-settings/deadline-queries";
import {
  pickSelectOption,
  selectedOption,
} from "../../../../../pick-select-option";
import { renderWithPreferences } from "../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../render-with-router";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    event: {
      create: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: create,
        }),
      },
      list: { key: () => ["event", "list"] },
    },
  },
}));

const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
const ANYONE = /Anyone with the link/u;
const EACH_BOOKING = /As each guest books/u;

const pickDay = async (field: string, day: number) => {
  if (screen.queryByRole("grid") === null) {
    fireEvent.click(screen.getByRole("button", { name: field }));
  }
  const calendar = await screen.findByRole("grid");
  const button = within(calendar)
    .getAllByRole("button")
    .find((cell) => cell.textContent === String(day));

  if (button === undefined) {
    throw new Error(`No day ${day} in the calendar`);
  }

  fireEvent.click(button);
};

const fillRequired = async () => {
  fireEvent.change(screen.getByLabelText("Event name"), {
    target: { value: "Robotics" },
  });
  await pickDay("Dates", 20);
  fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
  await waitFor(() => {
    expect(screen.queryByRole("grid")).toBeNull();
  });
};

// What was sent, in which leaving out late changes means they are not allowed.
const created = async (): Promise<object> => {
  await waitFor(() => {
    expect(create).toHaveBeenCalled();
  });

  return { allowLateChanges: false, ...create.mock.calls[0]?.[0] };
};

describe("CreateEventForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 4, 9, 0));
    create.mockReset();
    create.mockResolvedValue({ id: "evt_1", name: "Robotics" });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("starts with sensible defaults", async () => {
    renderWithRouter(<CreateEventForm />);

    await screen.findByRole("button", { name: "30 min", pressed: true });
    screen.getByRole("radio", { name: "Online", checked: true });
    screen.getByRole("radio", { name: ANYONE, checked: true });
    screen.getByRole("radio", { name: EACH_BOOKING, checked: true });
    expect(screen.getByRole("combobox", { name: "Time zone" })).toHaveProperty(
      "value",
      timeZone
    );
  });

  it("keeps every setting on one page, with the rarer ones behind More settings", async () => {
    renderWithRouter(<CreateEventForm />);
    const more = await screen.findByRole("button", { name: "More settings" });
    const inOrder = (elements: HTMLElement[]) =>
      elements.every((element, index) => {
        const before = elements[index - 1];

        return before === undefined || follows(before, element);
      });
    const event = screen.getByRole("group", { name: "Event" });
    const interviews = screen.getByRole("group", { name: "Interviews" });
    const booking = screen.getByRole("group", { name: "Booking" });

    expect(inOrder([event, interviews, booking, more])).toBe(true);
    expect(
      inOrder([
        within(event).getByLabelText("Event name"),
        within(event).getByRole("button", { name: "Dates" }),
        within(interviews).getByRole("group", { name: "Interview length" }),
        within(interviews).getByRole("group", { name: "Format" }),
        within(booking).getByRole("group", { name: "Who can book" }),
        within(booking).getByRole("group", {
          name: "When meetings are drafted",
        }),
        within(booking).getByRole("combobox", { name: "Time zone" }),
      ])
    ).toBe(true);
    expect(screen.queryByLabelText("Hosts per team")).toBeNull();
    expect(screen.queryByLabelText("Allowed emails")).toBeNull();

    fireEvent.click(more);
    fireEvent.click(screen.getByRole("radio", { name: "In person" }));
    await screen.findByRole("switch", { name: "Every meeting needs a room" });

    expect(
      inOrder([
        more,
        screen.getByLabelText("Hosts per team"),
        screen.getByLabelText("Guests per meeting"),
        screen.getByLabelText("Teams a guest can pick"),
        screen.getByRole("switch", { name: "Every meeting needs a room" }),
        screen.getByRole("switch", { name: "Fix meetings automatically" }),
      ])
    ).toBe(true);
    expect(screen.queryByLabelText("Allowed emails")).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete event" })).toBeNull();
  });

  it("asks for a name and a start date before creating", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Create event" })
    );

    await screen.findByText("Give your event a name");
    screen.getByText("Choose a start date");
    expect(create).not.toHaveBeenCalled();
  });

  it("offers to draft meetings manually, with when bookings close in either mode", async () => {
    renderWithRouter(<CreateEventForm />);
    const manually = await screen.findByRole("radio", { name: MANUALLY });
    screen.getByText(
      "Guests pick slots, and you draft the meetings when you're ready."
    );
    const expectEmptyDeadline = async () => {
      expect(closingDate().textContent).toBe("Pick a date");
      expect(await selectedOption("Time")).toBe("18:00");
      expect(isTimeDisabled()).toBe(true);
      expect(queryClear()).toBeNull();
      expect(queryLateChanges()).toBeNull();
      screen.getByText("Optional. In the event's time zone.");
    };
    await expectEmptyDeadline();
    expect(
      follows(
        screen.getByRole("group", { name: "When meetings are drafted" }),
        closingDate()
      )
    ).toBe(true);

    fireEvent.click(manually);

    await screen.findByRole("radio", { name: MANUALLY, checked: true });
    await expectEmptyDeadline();
  });

  it("picks the start and end as one range", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics" },
    });
    await pickDay("Dates", 20);
    await pickDay("Dates", 24);
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(create).toHaveBeenCalled();
    });
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      startsOn: "2027-01-20",
      endsOn: "2027-01-24",
    });
  });

  it("picks the month and year of the dates from lists in the calendar", async () => {
    renderWithRouter(<CreateEventForm />);
    const tenYears = Array.from({ length: 11 }, (_, index) =>
      String(2027 + index)
    );

    // A range, then a single day.
    fireEvent.click(await screen.findByRole("button", { name: "Dates" }));
    expect(await enabledMonths()).toHaveLength(12);
    expect(await years()).toEqual(tenYears);
    await pickDay("Dates", 20);
    await pickDay("Dates", 24);
    await waitFor(() => {
      expect(screen.queryByRole("grid")).toBeNull();
    });

    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("button", { name: "Dates" }));
    expect(await enabledMonths()).toHaveLength(12);
    expect(await years()).toEqual(tenYears);
  });

  it("creates the event with another length rounded to the nearest 5 minutes", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("button", { name: "Other" }));
    fireEvent.change(
      screen.getByRole("spinbutton", { name: "Minutes per interview" }),
      { target: { value: "48" } }
    );
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(create).toHaveBeenCalled();
    });
    expect(create.mock.calls[0]?.[0]).toMatchObject({ slotMinutes: 50 });
  });

  it.each([
    ["immediate", EACH_BOOKING],
    ["bulk", MANUALLY],
  ])(
    "needs no deadline in %s mode, even after a failed try",
    async (mode, choice) => {
      renderWithRouter(<CreateEventForm />);
      const submit = await screen.findByRole("button", {
        name: "Create event",
      });
      fireEvent.click(submit);
      await screen.findByText("Give your event a name");
      fireEvent.click(screen.getByRole("radio", { name: choice }));
      closingDate();

      await fillRequired();
      fireEvent.click(submit);

      expect(await created()).toMatchObject({ bulkDeadline: null, mode });
    }
  );

  it.each([
    ["immediate", EACH_BOOKING],
    ["bulk", MANUALLY],
  ])(
    "sends the deadline as the day and 24-hour time picked in %s mode",
    async (mode, choice) => {
      renderWithRouter(<CreateEventForm />);
      await screen.findByRole("button", { name: CLOSES });
      await fillRequired();
      fireEvent.click(screen.getByRole("radio", { name: choice }));
      await pickDay(CLOSES, 15);
      await waitFor(() => {
        expect(isTimeDisabled()).toBe(false);
      });
      await pickSelectOption("Time", "17:30");
      fireEvent.click(screen.getByRole("button", { name: "Create event" }));

      expect(await created()).toMatchObject({
        mode,
        bulkDeadline: "2027-01-15T17:30",
      });
    }
  );

  it("closes at 18:00 unless told otherwise, whichever way the drafting is changed", async () => {
    renderWithRouter(<CreateEventForm />);
    await screen.findByRole("button", { name: CLOSES });
    await fillRequired();
    await pickDay(CLOSES, 15);

    for (const choice of [MANUALLY, EACH_BOOKING]) {
      fireEvent.click(screen.getByRole("radio", { name: choice }));
      // biome-ignore lint/performance/noAwaitInLoops: one change after another.
      await screen.findByRole("radio", { name: choice, checked: true });
      expect(closingDate().textContent).toBe("15/01/2027");
    }
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    expect(await created()).toMatchObject({
      mode: "immediate",
      bulkDeadline: "2027-01-15T18:00",
    });
  });

  it.each([
    ["immediate", EACH_BOOKING],
    ["bulk", MANUALLY],
  ])("can clear the deadline picked in %s mode", async (mode, choice) => {
    renderWithRouter(<CreateEventForm />);
    await screen.findByRole("button", { name: CLOSES });
    await fillRequired();
    fireEvent.click(screen.getByRole("radio", { name: choice }));
    await pickDay(CLOSES, 15);
    await screen.findByRole("button", { name: CLEAR });

    await clearClosingDate();
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    expect(await created()).toMatchObject({ bulkDeadline: null, mode });
  });

  it("lets booked guests change times after the deadline only when switched on", async () => {
    renderWithRouter(<CreateEventForm />);
    await screen.findByRole("button", { name: CLOSES });
    expect(queryLateChanges()).toBeNull();
    await fillRequired();
    await pickDay(CLOSES, 15);

    const late = await screen.findByRole("switch", {
      name: LATE_CHANGES,
      checked: false,
    });
    screen.getByText(LATE_CHANGES_HELP);
    fireEvent.click(late);
    await screen.findByRole("switch", { name: LATE_CHANGES, checked: true });
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    expect(await created()).toMatchObject({
      allowLateChanges: true,
      bulkDeadline: "2027-01-15T18:00",
    });
  });

  it("only offers a required room for events that meet in person", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(
      await screen.findByRole("button", { name: "More settings" })
    );
    expect(
      screen.queryByRole("switch", { name: "Every meeting needs a room" })
    ).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: "In person" }));

    await screen.findByRole("switch", { name: "Every meeting needs a room" });
  });

  it("creates the event with what was entered", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics Society Recruitment" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("button", { name: "45 min" }));
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    expect(await created()).toEqual({
      name: "Robotics Society Recruitment",
      startsOn: "2027-01-20",
      endsOn: null,
      slotMinutes: 45,
      format: "online",
      access: "open",
      mode: "immediate",
      bulkDeadline: null,
      timeZone,
      groupCap: 1,
      hostsPerTeam: 1,
      maxTeams: null,
      requireRoom: false,
      autoReassign: false,
      allowLateChanges: false,
    });
  });

  it("opens the new event's page once it is created", async () => {
    const { router } = renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics Society Recruitment" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events/evt_1");
    });
  });

  it.each([
    { weekStart: "monday", first: "Monday" },
    { weekStart: "sunday", first: "Sunday" },
  ] as const)(
    "starts every calendar's weeks on $weekStart when that is chosen",
    async ({ first, weekStart }) => {
      renderWithPreferences(<CreateEventForm />, { weekStart });

      // A range, a single day, then the deadline's own calendar.
      fireEvent.click(await screen.findByRole("button", { name: "Dates" }));
      expect(await firstWeekday()).toBe(first);
      await pickDay("Dates", 20);
      await waitFor(() => {
        expect(screen.queryByRole("grid")).toBeNull();
      });

      fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
      fireEvent.click(screen.getByRole("button", { name: "Dates" }));
      expect(await firstWeekday()).toBe(first);
      await pickDay("Dates", 21);
      await waitFor(() => {
        expect(screen.queryByRole("grid")).toBeNull();
      });

      fireEvent.click(
        await screen.findByRole("button", { name: "Bookings close on" })
      );
      expect(await firstWeekday()).toBe(first);
    }
  );

  it("shows the dates picked the way the person chose", async () => {
    renderWithPreferences(<CreateEventForm />, { dateFormat: "mdy" });
    const dates = async () =>
      (await screen.findByRole("button", { name: "Dates" })).textContent;
    await screen.findByRole("button", { name: "Dates" });

    await pickDay("Dates", 20);
    await pickDay("Dates", 24);
    expect(await dates()).toBe("01/20/2027\u2009–\u200901/24/2027");

    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    expect(await dates()).toBe("From 01/20/2027");

    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    expect(await dates()).toBe("01/20/2027 – pick an end");
  });

  it("offers 12-hour deadline times to somebody who chose them, but sends 24-hour ones", async () => {
    renderWithPreferences(<CreateEventForm />, {
      dateFormat: "mdy",
      timeFormat: "12h",
    });

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics" },
    });
    await pickDay("Dates", 20);
    fireEvent.click(screen.getByRole("checkbox", { name: "No end date" }));
    await pickDay("Bookings close on", 15);
    await pickSelectOption("Time", "5:30 pm");

    await waitFor(async () => {
      expect(await selectedOption("Time")).toBe("5:30 pm");
    });
    expect(
      screen.getByRole("button", { name: "Bookings close on" }).textContent
    ).toBe("01/15/2027");
    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(create).toHaveBeenCalled();
    });
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      bulkDeadline: "2027-01-15T17:30",
    });
  });
});
