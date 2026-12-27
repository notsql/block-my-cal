import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WhenPicker } from "@/routes/_auth/events/$eventId/-components/schedule/when-picker";

import {
  choose,
  enabledMonths,
  firstWeekday,
  years,
} from "../../../../../../calendar-lists";
import {
  clockInput,
  clockOptions,
  clockValue,
  leaveClock,
  openClock,
  optionNamesIn,
  pickClock,
  pressEnter,
  typeClock,
} from "../../../../../../clock-combobox";
import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { stubPhone } from "../../../../../../stub-phone";
import { eventFixture } from "../event-fixture";
import { meetingFixture } from "./meeting-fixture";

const { times } = vi.hoisted(() => ({ times: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    meetingEdit: {
      times: {
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["meetingEdit", "times", input],
          queryFn: () => times(input),
        }),
      },
    },
  },
}));

// A clock time in Singapore on Saturday 09/01/2027, the day of the meeting at 10:00.
const at = (time: string, day = "2027-01-09") =>
  new Date(`${day}T${time}:00+08:00`);

const SUNDAY = "2027-01-10";
const FEB_10 = /February 10th/u;
const JAN_9 = /January 9th/u;
const JAN_10 = /January 10th/u;
const GUEST_PICK = /guest's pick/u;
const TWO_DIGITS = /^\d{2}$/u;
const HOURS_IN_DAY = 24;

const onPick = vi.fn();

const renderPicker = ({
  event = {},
  preferences = {},
  slotMinutes = 30,
  startWithTimes = true,
  suggested = [],
}: {
  event?: Parameters<typeof eventFixture>[0];
  preferences?: Parameters<typeof renderWithPreferences>[1];
  slotMinutes?: number;
  startWithTimes?: boolean;
  suggested?: Date[];
} = {}) =>
  renderWithPreferences(
    <WhenPicker
      event={eventFixture({ slotMinutes, ...event })}
      meeting={meetingFixture()}
      onPick={onPick}
      startWithTimes={startWithTimes}
      suggested={suggested}
    />,
    preferences
  );

const setTime = async () =>
  await screen.findByRole("button", { name: "Set time" });

const isSetTimeDisabled = async (): Promise<boolean> =>
  (await setTime()).hasAttribute("disabled");

const toggleOverride = async () => {
  fireEvent.click(
    await screen.findByRole("switch", { name: "Manual override" })
  );
};

const goToSunday = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Back to days" }));
  fireEvent.click(await screen.findByRole("button", { name: JAN_10 }));
};

beforeEach(() => {
  onPick.mockReset();
  times.mockReset().mockResolvedValue([at("10:00"), at("10:30"), at("14:00")]);
});

describe("WhenPicker", () => {
  it("offers only the hours, and the minutes in them, that are available", async () => {
    renderPicker();

    expect(await clockOptions("Hour")).toEqual(["10", "14"]);
    expect(await clockOptions("Minute")).toEqual(["00", "30"]);

    await pickClock("Hour", "14");

    expect(await clockOptions("Minute")).toEqual(["00"]);
  });

  it("starts on the meeting's current time, with nothing to set", async () => {
    renderPicker();

    expect(await clockValue("Hour")).toBe("10");
    expect(await clockValue("Minute")).toBe("00");
    expect(await isSetTimeDisabled()).toBe(true);
  });

  it("picks the time only when it is set", async () => {
    renderPicker();

    await pickClock("Minute", "30");
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("10:30"));
  });

  it("starts empty on another day, the hour first", async () => {
    times.mockResolvedValue([
      at("10:00"),
      at("11:00", SUNDAY),
      at("11:30", SUNDAY),
    ]);
    renderPicker();

    await goToSunday();

    expect(await clockValue("Hour")).toBe("");
    expect((await clockInput("Hour")).placeholder).toBe("HH");
    expect(await clockValue("Minute")).toBe("");
    expect((await clockInput("Minute")).placeholder).toBe("MM");
    expect(
      screen.getByRole("combobox", { name: "Minute" }).hasAttribute("disabled")
    ).toBe(true);
    expect(await isSetTimeDisabled()).toBe(true);

    await pickClock("Hour", "11");
    expect(await clockValue("Minute")).toBe("");
    expect(await isSetTimeDisabled()).toBe(true);
    await pickClock("Minute", "30");
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("11:30", SUNDAY));
  });

  describe("choosing an hour", () => {
    beforeEach(() => {
      times.mockResolvedValue([
        at("10:00"),
        at("11:00"),
        at("11:15"),
        at("12:45"),
        at("13:15"),
        at("13:30"),
      ]);
    });

    it("keeps the minute when the hour offers it", async () => {
      renderPicker({ slotMinutes: 15 });

      await pickClock("Hour", "11");

      expect(await clockValue("Minute")).toBe("00");
      expect(await isSetTimeDisabled()).toBe(false);
    });

    it("picks the only minute there is", async () => {
      renderPicker({ slotMinutes: 15 });

      await pickClock("Hour", "12");

      expect(await clockValue("Minute")).toBe("45");
      expect(await isSetTimeDisabled()).toBe(false);
    });

    it("clears a minute the hour does not offer", async () => {
      renderPicker({ slotMinutes: 15 });

      await pickClock("Hour", "13");

      expect(await clockValue("Minute")).toBe("");
      expect(await isSetTimeDisabled()).toBe(true);
    });
  });

  describe("on a day whose starts all share a minute", () => {
    it("asks only for the hour, and sets that hour's start", async () => {
      times.mockResolvedValue([
        at("10:00"),
        at("11:15", SUNDAY),
        at("14:15", SUNDAY),
      ]);
      renderPicker();
      await goToSunday();

      expect(await clockOptions("Hour")).toEqual(["11", "14"]);
      expect(screen.queryByRole("combobox", { name: "Minute" })).toBeNull();
      expect(await isSetTimeDisabled()).toBe(true);

      await pickClock("Hour", "14");
      expect(screen.queryByRole("combobox", { name: "Minute" })).toBeNull();
      fireEvent.click(await setTime());

      expect(onPick).toHaveBeenCalledExactlyOnceWith(at("14:15", SUNDAY));
    });

    it("never sets the meeting's own minute, which is not on offer", async () => {
      times.mockResolvedValue([at("10:30"), at("14:30")]);
      renderPicker();

      await pickClock("Hour", "14");
      fireEvent.click(await setTime());

      expect(onPick).toHaveBeenCalledExactlyOnceWith(at("14:30"));
    });

    it("asks only for the hour of an hourly event with the override on", async () => {
      times.mockResolvedValue([at("10:00")]);
      renderPicker({ slotMinutes: 60 });
      await toggleOverride();

      expect(await clockOptions("Hour")).toHaveLength(HOURS_IN_DAY);
      expect(screen.queryByRole("combobox", { name: "Minute" })).toBeNull();
      await pickClock("Hour", "15");
      fireEvent.click(await setTime());

      expect(onPick).toHaveBeenCalledExactlyOnceWith(at("15:00"));
    });
  });

  it("names the days the guests picked, and no others", async () => {
    times.mockResolvedValue([at("10:00"), at("11:00", SUNDAY)]);
    renderPicker({ startWithTimes: false, suggested: [at("11:00", SUNDAY)] });

    const picked = await screen.findByRole("button", { name: JAN_10 });
    expect(picked.getAttribute("aria-label")).toMatch(GUEST_PICK);
    expect(
      screen.getByRole("button", { name: JAN_9 }).getAttribute("aria-label")
    ).not.toMatch(GUEST_PICK);
  });

  it("offers every start on the slot grid with the override on", async () => {
    renderPicker();

    await toggleOverride();

    const hours = await clockOptions("Hour");
    expect(hours).toHaveLength(HOURS_IN_DAY);
    expect(hours.every((hour) => TWO_DIGITS.test(hour))).toBe(true);
    expect([hours.at(0), hours.at(-1)]).toEqual(["00", "23"]);

    await pickClock("Hour", "15");
    expect(await clockOptions("Minute")).toEqual(["00", "30"]);
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("15:00"));
  });

  it("will not set a busy time once the override is off again", async () => {
    renderPicker();

    await toggleOverride();
    await pickClock("Hour", "15");
    expect(await isSetTimeDisabled()).toBe(false);
    await toggleOverride();

    expect(await isSetTimeDisabled()).toBe(true);
    expect(await clockValue("Hour")).toBe("15");
    expect(await clockOptions("Hour")).toEqual(["10", "14"]);
  });

  it("names the hours and minutes holding a guest's pick", async () => {
    renderPicker({ suggested: [at("10:30"), at("14:00")] });

    expect(await clockOptions("Hour")).toEqual([
      "10, guest's pick",
      "14, guest's pick",
    ]);
    expect(await clockOptions("Minute")).toEqual(["00", "30, guest's pick"]);

    await pickClock("Hour", "14, guest's pick");
    await pickClock("Minute", "00, guest's pick");
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("14:00"));
  });

  it("says when the meeting's own day has no free times, until the override is on", async () => {
    times.mockResolvedValue([]);
    renderPicker();

    await screen.findByText("No free times on this day.");
    expect(screen.queryByRole("combobox")).toBeNull();

    await toggleOverride();

    await screen.findByRole("combobox", { name: "Hour" });
    expect(screen.queryByText("No free times on this day.")).toBeNull();
  });
});

describe("typing the hour and minute", () => {
  beforeEach(() => {
    times.mockResolvedValue([
      at("09:00"),
      at("09:30"),
      at("10:00"),
      at("10:30"),
      at("14:00"),
    ]);
  });

  it("selects the text on focus, and lists every option until something is typed", async () => {
    renderPicker();

    const hour = await clockInput("Hour");
    const list = await openClock("Hour");

    await waitFor(() => {
      expect([hour.selectionStart, hour.selectionEnd]).toEqual([0, 2]);
    });
    expect(optionNamesIn(list)).toEqual(["09", "10", "14"]);
  });

  it("narrows to the first match, which Enter chooses", async () => {
    renderPicker();

    await typeClock("Hour", "9");
    expect(optionNamesIn(await screen.findByRole("listbox"))).toEqual(["09"]);
    await pressEnter("Hour");

    expect(await clockValue("Hour")).toBe("09");
    await typeClock("Minute", "3");
    await pressEnter("Minute");
    expect(await clockValue("Minute")).toBe("30");
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("09:30"));
  });

  it("takes the first of several matches on Enter", async () => {
    renderPicker({ suggested: [at("14:00")] });

    await typeClock("Hour", "1");
    expect(optionNamesIn(await screen.findByRole("listbox"))).toEqual([
      "10",
      "14, guest's pick",
    ]);
    await typeClock("Hour", "14");
    await pressEnter("Hour");

    expect(await clockValue("Hour")).toBe("14");
    await typeClock("Hour", "1");
    await pressEnter("Hour");
    expect(await clockValue("Hour")).toBe("10");
  });

  it.each([
    { left: "14", text: "14", why: "names an option" },
    { left: "09", text: "9", why: "names an option without its zero" },
    { left: "10", text: "1", why: "only starts options" },
    { left: "10", text: "15", why: "is not on offer" },
    { left: "10", text: "abc", why: "is not a time" },
    { left: "10", text: "", why: "is cleared" },
  ])("shows $left after leaving text that $why", async ({ left, text }) => {
    renderPicker();

    await typeClock("Hour", text);
    await leaveClock("Hour");

    await waitFor(async () => {
      expect(await clockValue("Hour")).toBe(left);
    });
    expect(await clockValue("Minute")).toBe("00");
    expect(await isSetTimeDisabled()).toBe(left === "10");
  });

  it("stays empty when unknown text is left before anything was chosen", async () => {
    times.mockResolvedValue([at("10:00"), at("11:00", SUNDAY)]);
    renderPicker();

    await goToSunday();
    await typeClock("Hour", "15");
    await leaveClock("Hour");

    await waitFor(async () => {
      expect(await clockValue("Hour")).toBe("");
    });
  });

  it("says a time is not free, or with the override on that nothing matches", async () => {
    renderPicker();

    await typeClock("Hour", "15");
    await screen.findByText("Not a free time.");
    await leaveClock("Hour");
    await toggleOverride();
    await typeClock("Hour", "99");

    await screen.findByText("No match.");
    expect(screen.queryByText("Not a free time.")).toBeNull();
  });

  it("takes a bare 12-hour number when only one half of the day offers it", async () => {
    renderPicker({ preferences: { timeFormat: "12h" } });

    await typeClock("Hour", "2");
    await leaveClock("Hour");

    await waitFor(async () => {
      expect(await clockValue("Hour")).toBe("2 pm");
    });
  });

  describe("with every 12-hour hour on offer", () => {
    beforeEach(async () => {
      renderPicker({ preferences: { timeFormat: "12h" } });
      await toggleOverride();
    });

    it("lists the hours the text names exactly before those it only starts", async () => {
      await typeClock("Hour", "1");

      expect(optionNamesIn(await screen.findByRole("listbox"))).toEqual([
        "1 am",
        "1 pm",
        "12 am",
        "10 am",
        "11 am",
        "12 pm",
        "10 pm",
        "11 pm",
      ]);
    });

    it("chooses the exact hour on Enter, then lists the hours in clock order", async () => {
      await typeClock("Hour", "1");
      await screen.findByRole("listbox");
      await pressEnter("Hour");

      expect(await clockValue("Hour")).toBe("1 am");
      const hours = await clockOptions("Hour");
      expect(hours).toHaveLength(HOURS_IN_DAY);
      expect(hours.slice(0, 3)).toEqual(["12 am", "1 am", "2 am"]);
      fireEvent.click(await setTime());

      expect(onPick).toHaveBeenCalledExactlyOnceWith(at("01:00"));
    });
  });
});

describe("moving between the days and the times", () => {
  const event = { endsOn: "2027-02-20" };

  beforeEach(() => {
    times.mockResolvedValue([
      at("10:00"),
      at("11:00", SUNDAY),
      at("11:00", "2027-02-10"),
    ]);
  });

  it("replaces the calendar with the hour, focused but not opened", async () => {
    renderPicker({ startWithTimes: false });

    fireEvent.click(await screen.findByRole("button", { name: JAN_10 }));

    const hour = await clockInput("Hour");
    await waitFor(() => {
      expect(document.activeElement).toBe(hour);
    });
    expect(screen.queryByRole("listbox")).toBeNull();
    await waitFor(() => {
      expect(screen.queryByRole("grid")).toBeNull();
    });
  });

  it("goes back to the calendar on the day last chosen, with focus in it", async () => {
    renderPicker({ event, startWithTimes: false });

    fireEvent.click(
      await screen.findByRole("button", { name: "Go to the Next Month" })
    );
    fireEvent.click(await screen.findByRole("button", { name: FEB_10 }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Back to days" })
    );

    const grid = await screen.findByRole("grid", { name: "February 2027" });
    const chosen = within(grid).getByRole("gridcell", { selected: true });
    expect(chosen.textContent).toBe("10");
    await waitFor(() => {
      expect(
        grid.closest("[data-slot=calendar]")?.contains(document.activeElement)
      ).toBe(true);
    });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Back to days" })).toBeNull();
      expect(screen.queryByRole("combobox", { name: "Hour" })).toBeNull();
    });
  });
});

describe("the calendar's month and year", () => {
  it("offers only the event's months", async () => {
    renderPicker({ event: { endsOn: "2027-03-05" }, startWithTimes: false });

    expect(await enabledMonths()).toEqual(["Jan", "Feb", "Mar"]);
    expect(await years()).toEqual(["2027"]);
    await choose("month", "March");

    await screen.findByRole("grid", { name: "March 2027" });
    expect(screen.queryByRole("button", { name: "Back to days" })).toBeNull();
  });

  it("offers each year of an event that crosses into another", async () => {
    renderPicker({
      event: { endsOn: "2027-02-20", startsOn: "2026-11-20" },
      startWithTimes: false,
    });

    expect(await years()).toEqual(["2026", "2027"]);
    expect(await enabledMonths()).toEqual(["Jan", "Feb"]);
    await choose("year", "2026");

    await screen.findByRole("grid", { name: "November 2026" });
    expect(await enabledMonths()).toEqual(["Nov", "Dec"]);
  });

  it("covers the four weeks of an event with no end date", async () => {
    renderPicker({ event: { endsOn: null }, startWithTimes: false });

    expect(await enabledMonths()).toEqual(["Jan", "Feb"]);
  });
});

describe("WhenPicker on a phone", () => {
  beforeEach(stubPhone);

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const group = async (name: string): Promise<HTMLElement> =>
    await screen.findByRole("group", { name });

  const buttonNames = async (name: string): Promise<string[]> =>
    within(await group(name))
      .getAllByRole("button")
      .map(
        (button) =>
          button.getAttribute("aria-label") ?? button.textContent ?? ""
      );

  const pressedIn = async (name: string): Promise<(string | null)[]> =>
    within(await group(name))
      .queryAllByRole("button", { pressed: true })
      .map((button) => button.textContent);

  const press = async (name: string, option: string) => {
    fireEvent.click(
      within(await group(name)).getByRole("button", { name: option })
    );
  };

  it("shows the months and years in place of the days", async () => {
    renderPicker({ event: { endsOn: "2027-03-05" }, startWithTimes: false });

    expect(await years()).toEqual(["2027"]);
    await choose("month", "February");

    await screen.findByRole("grid", { name: "February 2027" });
  });

  it("shows the hours and minutes as buttons, with nothing to type in", async () => {
    renderPicker({ suggested: [at("14:00"), at("10:30")] });

    expect(await buttonNames("Hour")).toEqual([
      "10, guest's pick",
      "14, guest's pick",
    ]);
    expect(await buttonNames("Minute")).toEqual(["00", "30, guest's pick"]);
    expect(await pressedIn("Hour")).toEqual(["10"]);
    expect(await pressedIn("Minute")).toEqual(["00"]);
    expect(await isSetTimeDisabled()).toBe(true);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("sets the time pressed", async () => {
    renderPicker();

    await press("Minute", "30");
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("10:30"));
  });

  it("labels the hours in 12-hour time", async () => {
    renderPicker({ preferences: { timeFormat: "12h" } });

    expect(await buttonNames("Hour")).toEqual(["10 am", "2 pm"]);
  });

  it("keeps the chosen button pressed when it is pressed again", async () => {
    renderPicker();

    await press("Hour", "10");
    await press("Minute", "00");

    expect(await pressedIn("Hour")).toEqual(["10"]);
    expect(await pressedIn("Minute")).toEqual(["00"]);
  });

  it("shows the minutes once an hour is chosen", async () => {
    times.mockResolvedValue([
      at("10:00"),
      at("11:00", SUNDAY),
      at("11:30", SUNDAY),
    ]);
    renderPicker();

    await goToSunday();

    expect(await pressedIn("Hour")).toEqual([]);
    expect(screen.queryByRole("group", { name: "Minute" })).toBeNull();
    await press("Hour", "11");

    expect(await buttonNames("Minute")).toEqual(["00", "30"]);
    expect(await pressedIn("Minute")).toEqual([]);
    expect(await isSetTimeDisabled()).toBe(true);
  });

  it.each([
    { hour: "11", minute: ["00"], rule: "keeps a minute the hour offers" },
    { hour: "12", minute: ["45"], rule: "picks the only minute there is" },
    { hour: "13", minute: [], rule: "clears a minute not on offer" },
  ])("$rule", async ({ hour, minute }) => {
    times.mockResolvedValue([
      at("10:00"),
      at("11:00"),
      at("11:15"),
      at("12:45"),
      at("13:15"),
      at("13:30"),
    ]);
    renderPicker({ slotMinutes: 15 });

    await press("Hour", hour);

    expect(await pressedIn("Hour")).toEqual([hour]);
    expect(await pressedIn("Minute")).toEqual(minute);
    expect(await isSetTimeDisabled()).toBe(minute.length === 0);
  });

  it("asks only for the hour on a day whose starts all share a minute", async () => {
    times.mockResolvedValue([
      at("10:00"),
      at("11:15", SUNDAY),
      at("14:15", SUNDAY),
    ]);
    renderPicker();
    await goToSunday();

    await press("Hour", "14");
    expect(screen.queryByRole("group", { name: "Minute" })).toBeNull();
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("14:15", SUNDAY));
  });

  it("shows every hour with the override on, even on a day with none free", async () => {
    times.mockResolvedValue([]);
    renderPicker();

    await screen.findByText("No free times on this day.");
    expect(screen.queryByRole("group", { name: "Hour" })).toBeNull();
    await toggleOverride();

    expect(await buttonNames("Hour")).toHaveLength(HOURS_IN_DAY);
    await press("Hour", "15");
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("15:00"));
  });

  it.each([
    { day: "another day", focused: "11", name: JAN_10 },
    { day: "the meeting's own day", focused: "10", name: JAN_9 },
  ])(
    "moves focus to the hour after choosing $day",
    async ({ focused, name }) => {
      times.mockResolvedValue([
        at("09:00"),
        at("10:00"),
        at("11:00", SUNDAY),
        at("12:00", SUNDAY),
      ]);
      renderPicker({ startWithTimes: false });

      fireEvent.click(await screen.findByRole("button", { name }));

      const hour = within(await group("Hour")).getByRole("button", {
        name: focused,
      });
      await waitFor(() => {
        expect(document.activeElement).toBe(hour);
      });
    }
  );
});

describe("WhenPicker in the person's own format", () => {
  it("labels the hours in 12-hour time", async () => {
    renderPicker({
      preferences: { dateFormat: "mdy", timeFormat: "12h" },
      suggested: [at("14:00")],
    });

    await screen.findByText("Sat 01/09");
    expect(await clockValue("Hour")).toBe("10 am");
    expect(await clockOptions("Hour")).toEqual(["10 am", "2 pm, guest's pick"]);

    await pickClock("Hour", "2 pm, guest's pick");
    fireEvent.click(await setTime());

    expect(onPick).toHaveBeenCalledExactlyOnceWith(at("14:00"));
  });

  it.each([
    { weekStart: "monday", first: "Monday" },
    { weekStart: "sunday", first: "Sunday" },
  ] as const)(
    "starts the calendar's weeks on $weekStart",
    async ({ first, weekStart }) => {
      renderPicker({ preferences: { weekStart }, startWithTimes: false });

      expect(await firstWeekday()).toBe(first);
    }
  );
});
