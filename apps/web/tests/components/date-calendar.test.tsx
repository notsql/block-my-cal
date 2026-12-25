import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DateCalendar } from "@/components/date-calendar";

import {
  choose,
  enabledMonths,
  heading,
  openList,
  pressHeading,
  years,
} from "../calendar-lists";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const SHORT_MONTHS = MONTHS.map((month) => month.slice(0, 3));
const NEXT = "Go to the Next Month";
const PREVIOUS = "Go to the Previous Month";
const DECEMBER_10 = /December 10th, 2026/u;

const onSelect = vi.fn();

// December 2026, in a calendar that runs from 20/11/2026 to 05/02/2029.
const calendar = ({
  endMonth = new Date(2029, 1, 5),
  shown = new Date(2026, 11, 1),
  startMonth = new Date(2026, 10, 20),
}: {
  endMonth?: Date;
  shown?: Date;
  startMonth?: Date;
} = {}) => (
  <DateCalendar
    defaultMonth={shown}
    endMonth={endMonth}
    mode="single"
    onSelect={onSelect}
    startMonth={startMonth}
  />
);

const pressedIn = (list: HTMLElement): (string | null)[] =>
  within(list)
    .getAllByRole("button", { pressed: true })
    .map((choice) => choice.textContent);

const expectFocusOn = async (element: () => HTMLElement) => {
  await waitFor(() => {
    expect(document.activeElement).toBe(element());
  });
};

describe("DateCalendar", () => {
  beforeEach(() => {
    onSelect.mockReset();
  });

  it("heads the days with a month button and a year button, between the arrows", async () => {
    render(calendar());

    const month = screen.getByRole("button", {
      name: "Choose the month, December",
    });
    const year = screen.getByRole("button", { name: "Choose the year, 2026" });
    expect([month.textContent, year.textContent]).toEqual(["Dec", "2026"]);
    expect(month.getAttribute("aria-expanded")).toBe("false");
    expect(year.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("combobox")).toBeNull();
    screen.getByRole("button", { name: PREVIOUS });
    fireEvent.click(screen.getByRole("button", { name: NEXT }));

    await screen.findByRole("grid", { name: "January 2027" });
    screen.getByRole("button", { name: "Choose the month, January" });
    screen.getByRole("button", { name: "Choose the year, 2027" });
  });

  it("still picks a day", async () => {
    render(calendar());

    await heading("month");
    fireEvent.click(screen.getByRole("button", { name: DECEMBER_10 }));

    expect(onSelect.mock.calls[0]?.[0]).toEqual(new Date(2026, 11, 10));
  });

  it("lists the twelve months in place of the days", async () => {
    render(calendar({ shown: new Date(2027, 2, 1) }));

    const list = await openList("month");

    const choices = within(list).getAllByRole("button");
    expect(choices.map((choice) => choice.textContent)).toEqual(SHORT_MONTHS);
    for (const name of MONTHS) {
      within(list).getByRole("button", { name });
    }
    expect(pressedIn(list)).toEqual(["Mar"]);
    expect(
      within(list).getAllByRole("button", { pressed: false })
    ).toHaveLength(MONTHS.length - 1);
  });

  it("lists every year in the range in place of the days", async () => {
    render(calendar({ shown: new Date(2027, 2, 1) }));

    const list = await openList("year");

    expect(
      within(list)
        .getAllByRole("button")
        .map((choice) => choice.textContent)
    ).toEqual(["2026", "2027", "2028", "2029"]);
    expect(pressedIn(list)).toEqual(["2027"]);
    expect(
      within(list).getAllByRole("button", { pressed: false })
    ).toHaveLength(3);
  });

  it.each(["month", "year"] as const)(
    "hides the days and the arrows while the %s list is open",
    async (unit) => {
      render(calendar());

      await openList(unit);

      expect((await heading(unit)).getAttribute("aria-expanded")).toBe("true");
      expect(screen.queryByRole("grid")).toBeNull();
      expect(screen.queryByRole("button", { name: DECEMBER_10 })).toBeNull();
      expect(screen.queryByRole("button", { name: NEXT })).toBeNull();
      expect(screen.queryByRole("button", { name: PREVIOUS })).toBeNull();
    }
  );

  it.each([
    { enabled: SHORT_MONTHS.slice(10), year: 2026 },
    { enabled: SHORT_MONTHS, year: 2027 },
    { enabled: SHORT_MONTHS.slice(0, 2), year: 2029 },
  ])("only offers the months in range in $year", async ({ enabled, year }) => {
    const month = year === 2026 ? 11 : 0;
    render(calendar({ shown: new Date(year, month, 1) }));

    expect(await enabledMonths()).toEqual(enabled);
  });

  it("shows the days of the month chosen, picking no date", async () => {
    render(calendar({ shown: new Date(2027, 2, 1) }));

    await choose("month", "October");

    await screen.findByRole("grid", { name: "October 2027" });
    expect(screen.queryByRole("group", { name: "Months" })).toBeNull();
    screen.getByRole("button", { name: NEXT });
    await expectFocusOn(() =>
      screen.getByRole("button", { name: "Choose the month, October" })
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  it.each([
    {
      grid: "March 2028",
      shown: new Date(2027, 2, 1),
      which: "the same month",
      year: "2028",
    },
    {
      grid: "November 2026",
      shown: new Date(2027, 2, 1),
      which: "the first month in range",
      year: "2026",
    },
    {
      grid: "February 2029",
      shown: new Date(2027, 2, 1),
      which: "the last month in range",
      year: "2029",
    },
  ])(
    "shows $which when $year is chosen, picking no date",
    async ({ grid, shown, year }) => {
      render(calendar({ shown }));

      await choose("year", year);

      await screen.findByRole("grid", { name: grid });
      expect(screen.queryByRole("group", { name: "Years" })).toBeNull();
      await expectFocusOn(() =>
        screen.getByRole("button", { name: `Choose the year, ${year}` })
      );
      expect(onSelect).not.toHaveBeenCalled();
    }
  );

  it.each(["month", "year"] as const)(
    "goes back to the same days when the open %s button is pressed again",
    async (unit) => {
      render(calendar());

      await openList(unit);
      await pressHeading(unit);

      await screen.findByRole("grid", { name: "December 2026" });
      expect((await heading(unit)).getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByRole("group", { name: "Months" })).toBeNull();
      expect(screen.queryByRole("group", { name: "Years" })).toBeNull();
    }
  );

  it("switches from one list to the other", async () => {
    render(calendar());

    await openList("month");
    await openList("year");

    expect(screen.queryByRole("group", { name: "Months" })).toBeNull();
    expect((await heading("month")).getAttribute("aria-expanded")).toBe(
      "false"
    );
    expect((await heading("year")).getAttribute("aria-expanded")).toBe("true");
    await openList("month");
    expect(screen.queryByRole("group", { name: "Years" })).toBeNull();
  });

  it("moves focus to the shown month or year as its list opens", async () => {
    render(calendar());

    const months = await openList("month");
    await expectFocusOn(() =>
      within(months).getByRole("button", { name: "December" })
    );
    const list = await openList("year");
    await expectFocusOn(() =>
      within(list).getByRole("button", { name: "2026" })
    );
  });

  it("offers only the one year of a range within it", async () => {
    render(
      calendar({
        endMonth: new Date(2026, 11, 31),
        startMonth: new Date(2026, 10, 1),
      })
    );

    expect(await years()).toEqual(["2026"]);
  });

  describe.each([
    {
      around: "popover",
      ui: () => (
        <Popover>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverContent aria-label="Around">{calendar()}</PopoverContent>
        </Popover>
      ),
    },
    {
      around: "dialog",
      ui: () => (
        <Dialog>
          <DialogTrigger>Open</DialogTrigger>
          <DialogContent>
            <DialogTitle>Around</DialogTitle>
            {calendar()}
          </DialogContent>
        </Dialog>
      ),
    },
  ])("in a $around", ({ ui }) => {
    beforeEach(() => {
      render(ui());
      fireEvent.click(screen.getByRole("button", { name: "Open" }));
    });

    it.each(["month", "year"] as const)(
      "goes back to the days on Escape in the %s list, staying open",
      async (unit) => {
        const list = await openList(unit);
        const [shown] = within(list).getAllByRole("button", { pressed: true });

        fireEvent.keyDown(shown ?? list, { key: "Escape" });

        await screen.findByRole("grid", { name: "December 2026" });
        const button = await heading(unit);
        await expectFocusOn(() => button);
        screen.getByRole("dialog", { name: "Around" });
      }
    );

    it("stays open when a month or a year is chosen", async () => {
      await choose("month", "November");
      await screen.findByRole("grid", { name: "November 2026" });
      await choose("year", "2028");

      await screen.findByRole("grid", { name: "November 2028" });
      screen.getByRole("dialog", { name: "Around" });
    });
  });
});
