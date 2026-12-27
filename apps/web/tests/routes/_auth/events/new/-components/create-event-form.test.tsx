import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateEventForm } from "@/routes/_auth/events/new/-components/create-event-form";

import {
  choose,
  enabledMonths,
  firstWeekday,
  years,
} from "../../../../../calendar-lists";
import { follows } from "../../../../../components/booking/question-queries";
import {
  calendarOf,
  closeWithEscape,
  dateButton,
  dayIn,
  isCalendarOpen,
  isInvalid,
  noEndDate,
  openCalendar,
  pickDate,
  timeInput,
  typeTime,
  waitForNoCalendar,
} from "../../../../../components/event-settings/date-queries";
import {
  CLEAR,
  CLOSES,
  clearClosingDate,
  closingDate,
  closingTime,
  isTimeDisabled,
  LATE_CHANGES,
  LATE_CHANGES_HELP,
  MANUALLY,
  queryClear,
  queryLateChanges,
  typeClosingTime,
} from "../../../../../components/event-settings/deadline-queries";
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
const INVITED_ONLY = /Only people I invite/u;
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

// An event that starts on this day of the month shown, with no end date.
const pickStartOnly = async (day: number) => {
  fireEvent.click(noEndDate());
  await pickDate("Start date", day);
  await waitForNoCalendar();
};

const nameEvent = async () => {
  fireEvent.change(await screen.findByLabelText("Event name"), {
    target: { value: "Robotics" },
  });
};

const pressCreate = () => {
  fireEvent.click(screen.getByRole("button", { name: "Create event" }));
};

const fillRequired = async () => {
  fireEvent.change(screen.getByLabelText("Event name"), {
    target: { value: "Robotics" },
  });
  await pickStartOnly(20);
};

// What was sent, in which a setting left out has the value a new event gets.
const created = async (): Promise<object> => {
  await waitFor(() => {
    expect(create).toHaveBeenCalled();
  });

  return {
    allowChanges: true,
    allowLateChanges: false,
    endTime: null,
    startTime: null,
    thankYouMessage: "",
    ...create.mock.calls[0]?.[0],
  };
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
        within(event).getByRole("button", { name: "Start date" }),
        within(event).getByLabelText("Start time"),
        within(event).getByRole("button", { name: "End date" }),
        within(event).getByLabelText("End time"),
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
    expect(isInvalid(dateButton("Start date"))).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it("offers to draft meetings manually, with when bookings close in either mode", async () => {
    renderWithRouter(<CreateEventForm />);
    const manually = await screen.findByRole("radio", { name: MANUALLY });
    screen.getByText(
      "Guests pick slots, and you draft the meetings when you're ready."
    );
    const expectEmptyDeadline = () => {
      expect(closingDate().textContent).toBe("Pick a date");
      expect(closingTime().value).toBe("18:00");
      expect(isTimeDisabled()).toBe(true);
      expect(queryClear()).toBeNull();
      expect(queryLateChanges()).toBeNull();
      screen.getByText("Optional. In the event's time zone.");
    };
    expectEmptyDeadline();
    expect(
      follows(
        screen.getByRole("group", { name: "When meetings are drafted" }),
        closingDate()
      )
    ).toBe(true);

    fireEvent.click(manually);

    await screen.findByRole("radio", { name: MANUALLY, checked: true });
    expectEmptyDeadline();
  });

  describe("the start and end", () => {
    it("opens the end's calendar once a start is picked, on its month and not before it", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();

      await openCalendar("Start date");
      await choose("month", "February");
      await pickDate("Start date", 15);

      const calendar = await calendarOf("End date");
      expect(isCalendarOpen("Start date")).toBe(false);
      expect(screen.getByRole("grid", { name: "February 2027" })).toBe(
        calendar
      );
      expect(dayIn(calendar, 14).hasAttribute("disabled")).toBe(true);
      expect(dayIn(calendar, 15).hasAttribute("disabled")).toBe(false);

      await pickDate("End date", 18);
      await waitForNoCalendar();
      pressCreate();

      expect(await created()).toMatchObject({
        endTime: null,
        endsOn: "2027-02-18",
        startTime: null,
        startsOn: "2027-02-15",
      });
    });

    it("sends the times typed", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await pickDate("End date", 24);

      typeTime("Start time", "09:30");
      typeTime("End time", "17:05");
      pressCreate();

      expect(await created()).toMatchObject({
        endTime: "17:05",
        endsOn: "2027-01-24",
        startTime: "09:30",
        startsOn: "2027-01-20",
      });
    });

    it("means the whole day again once a time is emptied", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await pickDate("End date", 24);
      typeTime("Start time", "09:30");
      typeTime("End time", "17:05");

      typeTime("Start time", "");
      typeTime("End time", "");
      pressCreate();

      expect(await created()).toMatchObject({ endTime: null, startTime: null });
    });

    it("only closes on Escape, and then asks for the end beside its own field", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await calendarOf("End date");

      await closeWithEscape();

      expect(dateButton("Start date").textContent).toBe("20/01/2027");
      pressCreate();
      await screen.findByText("Choose an end date");
      expect(isInvalid(dateButton("End date"))).toBe(true);
      expect(isInvalid(dateButton("Start date"))).toBe(false);
      expect(create).not.toHaveBeenCalled();
    });

    it("keeps an end that is still valid when the start moves", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await pickDate("End date", 24);
      await waitForNoCalendar();

      await pickDate("Start date", 22);
      await calendarOf("End date");
      await closeWithEscape();
      pressCreate();

      expect(await created()).toMatchObject({
        endsOn: "2027-01-24",
        startsOn: "2027-01-22",
      });
    });

    it("clears an end that the start has moved past, and asks for another", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 10);
      await pickDate("End date", 12);
      await waitForNoCalendar();

      await pickDate("Start date", 20);
      await calendarOf("End date");
      await closeWithEscape();
      expect(dateButton("End date").textContent).not.toContain("12/01/2027");
      pressCreate();
      await screen.findByText("Choose an end date");
      expect(create).not.toHaveBeenCalled();

      await pickDate("End date", 21);
      pressCreate();
      expect(await created()).toMatchObject({
        endsOn: "2027-01-21",
        startsOn: "2027-01-20",
      });
    });

    it("can have no end, which drops the end date and time already given", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await pickDate("End date", 24);
      await waitForNoCalendar();
      typeTime("End time", "17:00");

      fireEvent.click(noEndDate());

      await waitFor(() => {
        expect(dateButton("End date").hasAttribute("disabled")).toBe(true);
      });
      expect(timeInput("End time").disabled).toBe(true);
      // With no end to pick, only the start's calendar opens.
      await pickDate("Start date", 21);
      await waitForNoCalendar();
      expect(isCalendarOpen("End date")).toBe(false);
      pressCreate();

      expect(await created()).toMatchObject({
        endTime: null,
        endsOn: null,
        startsOn: "2027-01-21",
      });
    });

    it("asks for an end date again once No end date is unticked", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickStartOnly(20);

      fireEvent.click(noEndDate());

      await waitFor(() => {
        expect(dateButton("End date").hasAttribute("disabled")).toBe(false);
      });
      expect(timeInput("End time").disabled).toBe(false);
      pressCreate();
      await screen.findByText("Choose an end date");
      expect(create).not.toHaveBeenCalled();
    });

    it("refuses an end before the start on the same day, beside the end time", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await pickDate("End date", 20);
      typeTime("Start time", "14:00");
      typeTime("End time", "13:00");

      pressCreate();

      await screen.findByText("End after the start time");
      expect(isInvalid(timeInput("End time"))).toBe(true);
      expect(isInvalid(dateButton("Start date"))).toBe(false);
      expect(isInvalid(timeInput("Start time"))).toBe(false);
      expect(create).not.toHaveBeenCalled();
    });

    it("picks the month and year from lists in the calendar", async () => {
      renderWithRouter(<CreateEventForm />);
      await screen.findByRole("button", { name: "Start date" });

      await openCalendar("Start date");

      expect(await enabledMonths()).toHaveLength(12);
      expect(await years()).toEqual(
        Array.from({ length: 11 }, (_, index) => String(2027 + index))
      );
    });
  });

  it("creates the event with another length rounded to the nearest 5 minutes", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics" },
    });
    await pickStartOnly(20);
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
    "sends the deadline as the day picked and the time typed, to the minute, in %s mode",
    async (mode, choice) => {
      renderWithRouter(<CreateEventForm />);
      await screen.findByRole("button", { name: CLOSES });
      await fillRequired();
      fireEvent.click(screen.getByRole("radio", { name: choice }));
      await pickDay(CLOSES, 15);
      await waitFor(() => {
        expect(isTimeDisabled()).toBe(false);
      });
      typeClosingTime("23:59");
      fireEvent.click(screen.getByRole("button", { name: "Create event" }));

      expect(await created()).toMatchObject({
        mode,
        bulkDeadline: "2027-01-15T23:59",
      });
    }
  );

  it("refuses a closing time that has been emptied", async () => {
    renderWithRouter(<CreateEventForm />);
    await screen.findByRole("button", { name: CLOSES });
    await fillRequired();
    await pickDay(CLOSES, 15);
    typeClosingTime("");

    fireEvent.click(screen.getByRole("button", { name: "Create event" }));

    await waitFor(() => {
      expect(closingTime().getAttribute("aria-invalid")).toBe("true");
    });
    expect(create).not.toHaveBeenCalled();
  });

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

  it("lets invited guests change times after the deadline only when switched on", async () => {
    renderWithRouter(<CreateEventForm />);
    await screen.findByRole("button", { name: CLOSES });
    expect(queryLateChanges()).toBeNull();
    await fillRequired();
    await pickDay(CLOSES, 15);
    // Anyone could open the link and give someone else's address, so nobody can change a booking.
    await screen.findByRole("button", { name: CLEAR });
    expect(queryLateChanges()).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: INVITED_ONLY }));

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
    await pickStartOnly(20);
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
      allowChanges: true,
      allowLateChanges: false,
      endTime: null,
      startTime: null,
      thankYouMessage: "",
    });
  });

  it("opens the new event's page once it is created", async () => {
    const { router } = renderWithRouter(<CreateEventForm />);

    fireEvent.change(await screen.findByLabelText("Event name"), {
      target: { value: "Robotics Society Recruitment" },
    });
    await pickStartOnly(20);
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

      await screen.findByRole("button", { name: "Start date" });
      await openCalendar("Start date");
      expect(await firstWeekday()).toBe(first);
      await pickDate("Start date", 20);
      await calendarOf("End date");
      expect(await firstWeekday()).toBe(first);
      await pickDate("End date", 21);
      await waitForNoCalendar();

      fireEvent.click(
        await screen.findByRole("button", { name: "Bookings close on" })
      );
      expect(await firstWeekday()).toBe(first);
    }
  );

  it("shows the dates picked the way the person chose", async () => {
    renderWithPreferences(<CreateEventForm />, { dateFormat: "mdy" });
    await screen.findByRole("button", { name: "Start date" });

    await pickDate("Start date", 20);
    await pickDate("End date", 24);

    expect(dateButton("Start date").textContent).toBe("01/20/2027");
    expect(dateButton("End date").textContent).toBe("01/24/2027");
  });
});
