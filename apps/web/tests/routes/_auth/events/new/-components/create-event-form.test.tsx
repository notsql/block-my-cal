import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CreateEventForm } from "@/routes/_auth/events/new/-components/create-event-form";

import {
  choose,
  enabledMonths,
  firstWeekday,
  openList,
  years,
} from "../../../../../calendar-lists";
import { click } from "../../../../../click";
import { follows } from "../../../../../components/booking/question-queries";
import {
  calendarOf,
  closeWithEscape,
  dateButton,
  dayIn,
  isCalendarOpen,
  isInvalid,
  monthsOf,
  noEndDate,
  openCalendar,
  pickDate,
  pickDates,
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
import { isDisabled } from "../../../../../is-disabled";
import { renderWithPreferences } from "../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../render-with-router";
import { stubPhone } from "../../../../../stub-phone";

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

const monthNames = (months: HTMLElement[]) =>
  months.map((month) => month.getAttribute("aria-label"));

const daysIn = (month: HTMLElement) =>
  within(month)
    .getAllByRole("button")
    .map((day) => day.textContent);

const daysUpTo = (last: number) =>
  Array.from({ length: last }, (_, index) => String(index + 1));

const rightOf = (months: HTMLElement[]): HTMLElement => {
  const [, right] = months;

  if (right === undefined) {
    throw new Error("The calendar shows fewer than two months");
  }

  return right;
};

const isDayDisabled = (calendar: HTMLElement, day: number): boolean =>
  dayIn(calendar, day).hasAttribute("disabled");

// A day in March, from a calendar that is open on an earlier month.
const pickMarchDay = async (day: number) => {
  await choose("month", "March");
  fireEvent.click(
    dayIn(await screen.findByRole("grid", { name: "March 2027" }), day)
  );
};

// A start in the month shown, and an end in March.
const pickDatesToMarch = async (start: number, end: number) => {
  await pickDate("Start date", start);
  await calendarOf("Start date");
  await pickMarchDay(end);
  await waitForNoCalendar();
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

// What was sent.
const created = async (): Promise<object> => {
  await waitFor(() => {
    expect(create).toHaveBeenCalled();
  });

  return create.mock.calls[0]?.[0];
};

describe("CreateEventForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 4, 9, 0));
    create.mockReset();
    create.mockResolvedValue({ id: "evt_1", name: "Robotics" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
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
    expect(timeInput("Start time").value).toBe("09:00");
    expect(timeInput("End time").value).toBe("18:00");
  });

  it("keeps every setting on one page, with the rarer ones behind More settings", async () => {
    renderWithRouter(<CreateEventForm />);
    const more = await screen.findByRole("button", { name: "More settings" });
    const inOrder = (elements: HTMLElement[]) =>
      elements.every((element, index) => {
        const before = elements[index - 1];

        return before === undefined || follows(before, element);
      });
    const details = screen.getByRole("region", { name: "Details" });
    const dates = screen.getByRole("region", { name: "Dates and times" });
    const interviews = screen.getByRole("region", { name: "Interviews" });
    const booking = screen.getByRole("region", { name: "Bookings" });
    const hours = within(dates).getByRole("group", { name: "Working hours" });

    expect(inOrder([details, dates, interviews, booking, more])).toBe(true);
    expect(
      inOrder([
        within(details).getByLabelText("Event name"),
        within(dates).getByRole("button", { name: "Start date" }),
        within(dates).getByRole("button", { name: "End date" }),
        within(dates).getByRole("checkbox", { name: "No end date" }),
        within(hours).getByLabelText("Start time"),
        within(hours).getByLabelText("End time"),
        within(dates).getByRole("combobox", { name: "Time zone" }),
        within(interviews).getByRole("group", { name: "Interview length" }),
        within(interviews).getByRole("group", { name: "Format" }),
        within(booking).getByRole("group", { name: "Who can book" }),
        within(booking).getByRole("group", {
          name: "When meetings are drafted",
        }),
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
    it("picks the start and then the end in one calendar, whose months stay put", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();

      await openCalendar("Start date");
      const months = await monthsOf("Start date");
      expect(monthNames(months)).toEqual(["January 2027", "February 2027"]);
      expect(months.map(daysIn)).toEqual([daysUpTo(31), daysUpTo(28)]);
      fireEvent.click(dayIn(rightOf(months), 15));

      await waitFor(() => {
        expect(dateButton("Start date").textContent).toBe("15/02/2027");
      });
      const after = await monthsOf("Start date");
      expect(isCalendarOpen("End date")).toBe(false);
      expect(monthNames(after)).toEqual(["January 2027", "February 2027"]);
      expect(isDayDisabled(rightOf(after), 14)).toBe(true);
      expect(isDayDisabled(rightOf(after), 15)).toBe(false);

      fireEvent.click(dayIn(rightOf(after), 18));
      await waitForNoCalendar();
      await waitFor(() => {
        expect(document.activeElement).toBe(dateButton("Start date"));
      });
      expect(isCalendarOpen("End date")).toBe(false);
      pressCreate();

      expect(await created()).toMatchObject({
        endTime: "18:00",
        endsOn: "2027-02-18",
        startTime: "09:00",
        startsOn: "2027-02-15",
      });
    });

    it("ends on the day it starts when that day is picked twice", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();

      await pickDates(20, 20);
      pressCreate();

      expect(await created()).toMatchObject({
        endsOn: "2027-01-20",
        startsOn: "2027-01-20",
      });
    });

    it("begins with the start again each time Start date is opened", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDate("Start date", 20);
      await calendarOf("Start date");
      await closeWithEscape();

      const calendar = await openCalendar("Start date");
      expect(isDayDisabled(calendar, 11)).toBe(false);
      await pickDates(11, 13);
      pressCreate();

      expect(await created()).toMatchObject({
        endsOn: "2027-01-13",
        startsOn: "2027-01-11",
      });
    });

    it("changes only the end from End date, with the end's month on the right", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDatesToMarch(20, 3);

      await openCalendar("End date");
      const months = await monthsOf("End date");
      expect(monthNames(months)).toEqual(["February 2027", "March 2027"]);
      fireEvent.click(dayIn(rightOf(months), 10));
      await waitForNoCalendar();
      await waitFor(() => {
        expect(document.activeElement).toBe(dateButton("End date"));
      });
      pressCreate();

      expect(await created()).toMatchObject({
        endsOn: "2027-03-10",
        startsOn: "2027-01-20",
      });
    });

    it("opens End date on the start's month, on the left, when the end is in it too", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDates(20, 24);

      const calendar = await openCalendar("End date");

      expect(monthNames(await monthsOf("End date"))).toEqual([
        "January 2027",
        "February 2027",
      ]);
      expect(isDayDisabled(calendar, 19)).toBe(true);
      expect(isDayDisabled(calendar, 20)).toBe(false);
    });

    it("opens End date on the start's month, on the left, when there is no end", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await openCalendar("Start date");
      fireEvent.click(dayIn(rightOf(await monthsOf("Start date")), 15));
      await calendarOf("Start date");
      await closeWithEscape();

      const calendar = await openCalendar("End date");

      expect(monthNames(await monthsOf("End date"))).toEqual([
        "February 2027",
        "March 2027",
      ]);
      expect(isDayDisabled(calendar, 14)).toBe(true);
      expect(isDayDisabled(calendar, 15)).toBe(false);
    });

    it("begins with the start from End date when there is none, then picks the end", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();

      await pickDate("End date", 20);
      await waitFor(() => {
        expect(dateButton("Start date").textContent).toBe("20/01/2027");
      });
      expect(dateButton("End date").textContent).toBe("Pick a date");
      expect(monthNames(await monthsOf("End date"))).toEqual([
        "January 2027",
        "February 2027",
      ]);
      fireEvent.click(dayIn(await calendarOf("End date"), 24));
      await waitForNoCalendar();
      pressCreate();

      expect(await created()).toMatchObject({
        endsOn: "2027-01-24",
        startsOn: "2027-01-20",
      });
    });

    it("hands the open calendar to the other date when its button is pressed", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDates(20, 24);

      await openCalendar("Start date");
      click(dateButton("End date"));
      expect(await monthsOf("End date")).toHaveLength(2);
      expect(isCalendarOpen("Start date")).toBe(false);
      fireEvent.click(dayIn(await calendarOf("End date"), 26));
      await waitForNoCalendar();
      expect(dateButton("Start date").textContent).toBe("20/01/2027");
      expect(dateButton("End date").textContent).toBe("26/01/2027");

      await openCalendar("End date");
      click(dateButton("Start date"));
      expect(await monthsOf("Start date")).toHaveLength(2);
      expect(isCalendarOpen("End date")).toBe(false);
      fireEvent.click(dayIn(await calendarOf("Start date"), 22));
      await waitFor(() => {
        expect(dateButton("Start date").textContent).toBe("22/01/2027");
      });
      expect(dateButton("End date").textContent).toBe("26/01/2027");
    });

    it("shows one month on a phone, for the start and then the end", async () => {
      stubPhone();
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await openCalendar("Start date");
      expect(monthNames(await monthsOf("Start date"))).toEqual([
        "January 2027",
      ]);

      await pickDate("Start date", 20);
      expect(monthNames(await monthsOf("Start date"))).toEqual([
        "January 2027",
      ]);
      await pickMarchDay(3);
      await waitForNoCalendar();
      expect(dateButton("End date").textContent).toBe("03/03/2027");

      await openCalendar("End date");
      expect(monthNames(await monthsOf("End date"))).toEqual(["March 2027"]);
    });

    it("keeps a month chosen from a heading on that heading's side", async () => {
      renderWithRouter(<CreateEventForm />);
      await screen.findByRole("button", { name: "Start date" });
      await openCalendar("Start date");

      await openList("month", "right");
      expect(screen.queryAllByRole("grid")).toHaveLength(0);
      fireEvent.click(screen.getByRole("button", { name: "June" }));
      await screen.findByRole("grid", { name: "June 2027" });
      expect(monthNames(await monthsOf("Start date"))).toEqual([
        "May 2027",
        "June 2027",
      ]);

      await choose("month", "March", "left");
      await screen.findByRole("grid", { name: "March 2027" });
      expect(monthNames(await monthsOf("Start date"))).toEqual([
        "March 2027",
        "April 2027",
      ]);
    });

    it("sends the times typed", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDates(20, 24);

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

    it("sends no limit for a time that is emptied", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDates(20, 24);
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
      await calendarOf("Start date");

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
      await pickDates(20, 24);

      await pickDate("Start date", 22);
      await calendarOf("Start date");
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
      await pickDates(10, 12);

      await pickDate("Start date", 20);
      await calendarOf("Start date");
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

    it("can have no end date, which drops only the date already given", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDates(20, 24);
      typeTime("End time", "17:00");

      fireEvent.click(noEndDate());

      await waitFor(() => {
        expect(dateButton("End date").hasAttribute("disabled")).toBe(true);
      });
      expect(timeInput("End time").disabled).toBe(false);
      expect(timeInput("End time").value).toBe("17:00");
      // With no end to pick, only the start's calendar opens.
      await pickDate("Start date", 21);
      await waitForNoCalendar();
      expect(isCalendarOpen("End date")).toBe(false);
      pressCreate();

      expect(await created()).toMatchObject({
        endTime: "17:00",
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
      pressCreate();
      await screen.findByText("Choose an end date");
      expect(create).not.toHaveBeenCalled();
    });

    it("refuses hours that end before they start on a longer event, beside the end time", async () => {
      renderWithRouter(<CreateEventForm />);
      await nameEvent();
      await pickDates(20, 24);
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

  it("greys out a required room until the event meets in person", async () => {
    renderWithRouter(<CreateEventForm />);

    fireEvent.click(
      await screen.findByRole("button", { name: "More settings" })
    );
    const needsRoom = () =>
      screen.getByRole("switch", {
        name: "Every meeting needs a room",
        checked: false,
      });
    expect(isDisabled(needsRoom())).toBe(true);

    fireEvent.click(screen.getByRole("radio", { name: "In person" }));

    await waitFor(() => {
      expect(isDisabled(needsRoom())).toBe(false);
    });
  });

  it("creates the event with what was entered, and a default for every other setting", async () => {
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
      allowLateChanges: false,
      changeScope: "times_and_answers",
      allowedEmails: [],
      endTime: "18:00",
      startTime: "09:00",
      thankYouMessage: "",
      verifyEmail: false,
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
      await pickDates(20, 21);
      await openCalendar("End date");
      expect(await firstWeekday()).toBe(first);
      await closeWithEscape();

      fireEvent.click(
        await screen.findByRole("button", { name: "Bookings close on" })
      );
      expect(await firstWeekday()).toBe(first);
    }
  );

  it("shows the dates picked the way the person chose", async () => {
    renderWithPreferences(<CreateEventForm />, { dateFormat: "mdy" });
    await screen.findByRole("button", { name: "Start date" });

    await pickDates(20, 24);

    expect(dateButton("Start date").textContent).toBe("01/20/2027");
    expect(dateButton("End date").textContent).toBe("01/24/2027");
  });
});
