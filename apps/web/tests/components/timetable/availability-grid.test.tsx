import {
  act,
  fireEvent,
  isInaccessible,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { rowStarts } from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";

import { blockTimes } from "../../block-times";
import {
  cancelledSwipe,
  comeToRest,
  fakeSidewaysScroll,
  scrollSideways,
  swipe,
  swipeCell,
  swipeWithTwoFingers,
  touchDown,
  touchUp,
} from "../../swipe";

// Asia/Singapore runs 8 hours ahead of UTC all year.
const at = (day: string, time: string) => new Date(`${day}T${time}:00+08:00`);
const range = (day: string, from: string, to: string): Range => ({
  startsAt: at(day, from),
  endsAt: at(day, to),
});

const renderGrid = (blocks: Range[] = [], offered?: Range[]) => {
  const onChange = vi.fn();

  render(
    <AvailabilityGrid
      blocks={blocks}
      cell={30}
      days={["2027-01-20", "2027-01-21"]}
      label="Your availability"
      offered={offered}
      onChange={onChange}
      rows={[540, 570, 600]}
      timeZone="Asia/Singapore"
    />
  );

  return onChange;
};

const cell = (name: string) => screen.getByRole("button", { name });

describe("AvailabilityGrid", () => {
  it("shows each day and time, with saved time filled in", () => {
    renderGrid([range("2027-01-20", "09:00", "09:30")]);

    screen.getByRole("table", { name: "Your availability" });
    screen.getByRole("columnheader", { name: "Wed 20/01" });
    screen.getByRole("rowheader", { name: "09:30" });
    expect(cell("Wed 20/01, 09:00 to 09:30").getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(cell("Thu 21/01, 09:00 to 09:30").getAttribute("aria-pressed")).toBe(
      "false"
    );
  });

  it("marks a cell free when pressed from the keyboard", () => {
    const onChange = renderGrid([range("2027-01-20", "09:00", "09:30")]);

    fireEvent.click(cell("Wed 20/01, 09:30 to 10:00"));

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "10:00"),
    ]);
  });

  it("clears a free cell when pressed again", () => {
    const onChange = renderGrid([range("2027-01-20", "09:00", "10:00")]);

    fireEvent.click(cell("Wed 20/01, 09:00 to 09:30"));

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:30", "10:00"),
    ]);
  });

  it("fills every cell in the box dragged across", () => {
    const onChange = renderGrid();

    fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerEnter(cell("Thu 21/01, 10:00 to 10:30"), {
      pointerType: "mouse",
    });
    fireEvent.pointerUp(window);

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "10:30"),
      range("2027-01-21", "09:00", "10:30"),
    ]);
  });

  it("clears the box when the drag starts on a free cell", () => {
    const onChange = renderGrid([range("2027-01-20", "09:00", "10:30")]);

    fireEvent.pointerDown(cell("Wed 20/01, 09:30 to 10:00"), {
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerEnter(cell("Wed 20/01, 10:00 to 10:30"), {
      pointerType: "mouse",
    });
    fireEvent.pointerUp(window);

    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "09:30"),
    ]);
  });

  it("fills every cell a finger is dragged across", () => {
    const onChange = renderGrid();
    const from = cell("Wed 20/01, 09:00 to 09:30");
    const to = cell("Wed 20/01, 10:00 to 10:30");
    // A finger stays captured by the cell it started on; the grid looks for the cell under it.
    // jsdom has no layout, so it is told which cell is there.
    Object.defineProperty(document, "elementFromPoint", {
      configurable: true,
      value: () => to,
    });

    fireEvent.pointerDown(from, { button: 0, pointerType: "touch" });
    fireEvent.pointerMove(window, {
      clientX: 10,
      clientY: 90,
      pointerType: "touch",
    });
    fireEvent.pointerUp(window);
    fireEvent.click(from, { detail: 1 });

    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-20", "09:00", "10:30"),
    ]);
  });

  it("still picks one cell with a tap", () => {
    const onChange = renderGrid();
    const tapped = cell("Thu 21/01, 09:30 to 10:00");

    fireEvent.pointerDown(tapped, { button: 0, pointerType: "touch" });
    fireEvent.pointerUp(window);
    fireEvent.click(tapped, { detail: 1 });

    expect(onChange).toHaveBeenCalledOnce();
    expect(onChange).toHaveBeenCalledWith([
      range("2027-01-21", "09:30", "10:00"),
    ]);
  });

  // The browser sends pointercancel when it takes a touch over to scroll.
  it.each([
    { start: "an empty cell", time: "10:00 to 10:30", pressed: "false" },
    { start: "a filled cell", time: "09:00 to 09:30", pressed: "true" },
  ])(
    "changes nothing when a touch on $start turns into a scroll",
    ({ time, pressed }) => {
      const onChange = renderGrid([range("2027-01-20", "09:00", "09:30")]);
      const touched = cell(`Wed 20/01, ${time}`);

      fireEvent.pointerDown(touched, { button: 0, pointerType: "touch" });
      fireEvent.pointerCancel(window, { pointerType: "touch" });

      expect(onChange).not.toHaveBeenCalled();
      expect(touched.getAttribute("aria-pressed")).toBe(pressed);
    }
  );

  it("still picks one cell with a tap after a scroll", () => {
    const onChange = renderGrid();
    const tapped = cell("Thu 21/01, 09:30 to 10:00");

    fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
      button: 0,
      pointerType: "touch",
    });
    fireEvent.pointerCancel(window, { pointerType: "touch" });
    fireEvent.pointerDown(tapped, { button: 0, pointerType: "touch" });
    fireEvent.pointerUp(window, { pointerType: "touch" });
    fireEvent.click(tapped, { detail: 1 });

    expect(onChange.mock.calls).toEqual([
      [[range("2027-01-21", "09:30", "10:00")]],
    ]);
  });

  it("still fills the box dragged across after a scroll", () => {
    const onChange = renderGrid();

    fireEvent.pointerDown(cell("Thu 21/01, 09:00 to 09:30"), {
      button: 0,
      pointerType: "touch",
    });
    fireEvent.pointerCancel(window, { pointerType: "touch" });
    fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
      button: 0,
      pointerType: "mouse",
    });
    fireEvent.pointerEnter(cell("Wed 20/01, 10:00 to 10:30"), {
      pointerType: "mouse",
    });
    fireEvent.pointerUp(window, { pointerType: "mouse" });

    expect(onChange.mock.calls).toEqual([
      [[range("2027-01-20", "09:00", "10:30")]],
    ]);
  });

  it("moves between cells with the arrow keys", () => {
    renderGrid();

    const first = cell("Wed 20/01, 09:00 to 09:30");
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(document.activeElement).toBe(cell("Wed 20/01, 09:30 to 10:00"));

    fireEvent.keyDown(document.activeElement ?? first, { key: "ArrowRight" });
    expect(document.activeElement).toBe(cell("Thu 21/01, 09:30 to 10:00"));
  });

  describe("when picking from offered times", () => {
    const offered = [
      range("2027-01-20", "09:00", "09:30"),
      range("2027-01-20", "10:00", "10:30"),
    ];

    it("leaves times not on offer alone", () => {
      const onChange = renderGrid([], offered);

      fireEvent.click(cell("Wed 20/01, 09:30 to 10:00"));
      fireEvent.click(cell("Thu 21/01, 09:00 to 09:30"));

      expect(onChange).not.toHaveBeenCalled();
    });

    it("picks only offered times in the box dragged across", () => {
      const onChange = renderGrid([], offered);

      fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
        button: 0,
        pointerType: "mouse",
      });
      fireEvent.pointerEnter(cell("Wed 20/01, 10:00 to 10:30"), {
        pointerType: "mouse",
      });
      fireEvent.pointerUp(window);

      expect(onChange).toHaveBeenCalledWith(offered);
    });

    it("picks a whole day from its heading", () => {
      const onChange = renderGrid([], offered);

      fireEvent.click(
        screen.getByRole("button", { name: "Wed 20/01, pick all" })
      );

      expect(onChange).toHaveBeenCalledWith(offered);
    });

    it("clears a day whose offered times are all picked", () => {
      const onChange = renderGrid(offered, offered);

      fireEvent.click(screen.getByRole("button", { name: "Wed 20/01, clear" }));

      expect(onChange).toHaveBeenCalledWith([]);
    });
  });

  describe("when detailed", () => {
    const WED = "2027-01-20";
    const THU = "2027-01-21";

    const gridOf = (
      props: Partial<Parameters<typeof AvailabilityGrid>[0]> = {}
    ) => (
      <AvailabilityGrid
        blocks={[]}
        cell={30}
        days={[WED, THU]}
        detailed
        label="Your availability"
        onChange={vi.fn()}
        rows={[540, 570, 600]}
        timeZone="Asia/Singapore"
        {...props}
      />
    );
    const press = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
    };

    it("marks every row shown on a day from its heading, keeping other marks", () => {
      const onChange = vi.fn();
      render(
        gridOf({
          blocks: [
            range(WED, "07:00", "07:10"),
            range(WED, "09:30", "09:40"),
            range(THU, "09:00", "09:10"),
          ],
          onChange,
        })
      );

      expect(
        screen.getByRole("button", { name: "Wed 20/01, mark all day" })
          .textContent
      ).toBe("Wed 20");
      press("Wed 20/01, mark all day");

      expect(onChange.mock.calls).toEqual([
        [
          [
            range(WED, "07:00", "07:10"),
            range(WED, "09:00", "10:30"),
            range(THU, "09:00", "09:10"),
          ],
        ],
      ]);
    });

    it("clears only the rows shown once they are all marked", () => {
      const onChange = vi.fn();
      render(
        gridOf({
          blocks: [range(WED, "08:00", "12:00"), range(THU, "09:00", "10:30")],
          onChange,
        })
      );

      expect(
        screen.getByRole("button", { name: "Wed 20/01, clear all day" })
          .textContent
      ).toBe("Wed 20");
      press("Wed 20/01, clear all day");

      expect(onChange.mock.calls).toEqual([
        [
          [
            range(WED, "08:00", "09:00"),
            range(WED, "10:30", "12:00"),
            range(THU, "09:00", "10:30"),
          ],
        ],
      ]);
    });

    it("offers to mark a day while any row shown is unmarked or part marked", () => {
      const { rerender } = render(
        gridOf({ blocks: [range(WED, "09:00", "10:30")] })
      );
      screen.getByRole("button", { name: "Wed 20/01, clear all day" });

      rerender(gridOf({ blocks: [range(WED, "09:00", "10:20")] }));
      screen.getByRole("button", { name: "Wed 20/01, mark all day" });
    });

    it.each([
      {
        run: "several cells, in the first of them",
        blocks: [range(WED, "09:00", "10:30")],
        expected: { "Wed 20/01, 09:00 to 09:30": "09:00 – 10:30" },
      },
      {
        run: "one cell",
        blocks: [range(WED, "09:30", "10:00")],
        expected: { "Wed 20/01, 09:30 to 10:00": "09:30 – 10:00" },
      },
      {
        run: "each of two on one day",
        blocks: [range(WED, "09:00", "09:30"), range(WED, "10:00", "10:30")],
        expected: {
          "Wed 20/01, 09:00 to 09:30": "09:00 – 09:30",
          "Wed 20/01, 10:00 to 10:30": "10:00 – 10:30",
        },
      },
      {
        run: "the same time on two days",
        blocks: [range(WED, "09:00", "10:00"), range(THU, "09:00", "10:00")],
        expected: {
          "Wed 20/01, 09:00 to 09:30": "09:00 – 10:00",
          "Thu 21/01, 09:00 to 09:30": "09:00 – 10:00",
        },
      },
      {
        run: "only the cells on screen",
        blocks: [range(WED, "08:00", "12:00")],
        expected: { "Wed 20/01, 09:00 to 09:30": "09:00 – 10:30" },
      },
      {
        run: "only the cells marked in full",
        blocks: [range(WED, "09:10", "10:20")],
        expected: { "Wed 20/01, 09:30 to 10:00": "09:30 – 10:00" },
      },
    ])("writes the times of a run: $run", ({ blocks, expected }) => {
      render(gridOf({ blocks }));

      expect(blockTimes()).toEqual(expected);
    });

    it("ends a run at midnight and starts another on the next day", () => {
      render(
        gridOf({
          blocks: [
            {
              startsAt: at(WED, "23:00"),
              endsAt: at(THU, "01:00"),
            },
          ],
          rows: rowStarts(30, true),
        })
      );

      expect(blockTimes()).toEqual({
        "Wed 20/01, 23:00 to 23:30": "23:00 – 00:00",
        "Thu 21/01, 00:00 to 00:30": "00:00 – 01:00",
      });
      cell("Wed 20/01, 23:30 to 00:00");
    });

    it("keeps the times from assistive tech, and the cell's name and state as they were", () => {
      render(gridOf({ blocks: [range(WED, "09:00", "10:00")] }));

      expect(isInaccessible(screen.getByText("09:00 – 10:00"))).toBe(true);
      expect(
        cell("Wed 20/01, 09:00 to 09:30").getAttribute("aria-pressed")
      ).toBe("true");
      expect(
        cell("Wed 20/01, 10:00 to 10:30").getAttribute("aria-pressed")
      ).toBe("false");
    });

    it("updates the times during a drag that marks", () => {
      const onChange = vi.fn();
      render(gridOf({ onChange }));

      fireEvent.pointerDown(cell("Wed 20/01, 09:00 to 09:30"), {
        button: 0,
        pointerType: "mouse",
      });
      expect(blockTimes()).toEqual({
        "Wed 20/01, 09:00 to 09:30": "09:00 – 09:30",
      });

      fireEvent.pointerEnter(cell("Wed 20/01, 10:00 to 10:30"), {
        pointerType: "mouse",
      });
      expect(blockTimes()).toEqual({
        "Wed 20/01, 09:00 to 09:30": "09:00 – 10:30",
      });
      expect(onChange).not.toHaveBeenCalled();
    });

    it("splits the times during a drag that clears", () => {
      render(gridOf({ blocks: [range(WED, "09:00", "10:30")] }));

      fireEvent.pointerDown(cell("Wed 20/01, 09:30 to 10:00"), {
        button: 0,
        pointerType: "mouse",
      });

      expect(blockTimes()).toEqual({
        "Wed 20/01, 09:00 to 09:30": "09:00 – 09:30",
        "Wed 20/01, 10:00 to 10:30": "10:00 – 10:30",
      });
    });

    describe("on a known day", () => {
      const days = ["2027-01-09", "2027-01-10", "2027-01-11"];
      const todays = () =>
        screen
          .getAllByRole("columnheader")
          .filter((heading) => heading.getAttribute("aria-current") === "date")
          .map((heading) => heading.textContent);

      beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2027-01-09T17:00:00Z"));
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      // One moment, two dates: whatever zone the tests run in, one of these differs from it.
      it.each([
        { timeZone: "Asia/Singapore", today: "Sun 10" },
        { timeZone: "America/New_York", today: "Sat 9" },
      ])("marks only $today as today in $timeZone", ({ timeZone, today }) => {
        render(gridOf({ days, timeZone }));

        expect(todays()).toEqual([today]);
      });

      it("marks no day when today is not shown, or without the detail", () => {
        const { rerender } = render(gridOf({ days }));
        expect(todays()).toHaveLength(1);

        rerender(gridOf({ days: [WED, THU] }));
        expect(todays()).toEqual([]);

        rerender(gridOf({ days, detailed: undefined }));
        expect(todays()).toEqual([]);

        rerender(gridOf({ days, offered: [] }));
        expect(todays()).toEqual([]);
      });
    });

    it("has plain headings and no times unless asked", () => {
      const blocks = [range(WED, "09:00", "10:00")];
      const { rerender } = render(gridOf({ blocks }));
      screen.getByRole("button", { name: "Wed 20/01, mark all day" });
      expect(Object.keys(blockTimes())).toHaveLength(1);

      rerender(gridOf({ blocks, detailed: undefined }));

      const heading = screen.getByRole("columnheader", { name: "Wed 20/01" });
      expect(within(heading).queryByRole("button")).toBeNull();
      expect(blockTimes()).toEqual({});
    });

    it("changes nothing when picking from offered times", () => {
      const blocks = [range(WED, "09:00", "10:00")];
      const { rerender } = render(gridOf({ blocks }));
      screen.getByRole("button", { name: "Wed 20/01, mark all day" });
      expect(Object.keys(blockTimes())).toHaveLength(1);

      rerender(
        gridOf({
          blocks,
          offered: [...blocks, range(THU, "09:00", "10:00")],
        })
      );

      screen.getByRole("button", { name: "Wed 20/01, clear" });
      screen.getByRole("button", { name: "Thu 21/01, pick all" });
      expect(blockTimes()).toEqual({});
    });
  });

  describe("the row of days above a scrolling grid", () => {
    const threeDays = ["2027-01-20", "2027-01-21", "2027-01-22"];

    const gridOf = (
      days: string[],
      { onChange = vi.fn(), scrolls = true } = {}
    ) => (
      <AvailabilityGrid
        blocks={[]}
        cell={30}
        days={days}
        label="Your availability"
        onChange={onChange}
        rows={[540, 570, 600]}
        scrolls={scrolls}
        timeZone="Asia/Singapore"
      />
    );
    const dayRow = () => screen.getByRole("group", { name: "Days" });

    // jsdom has no layout, so it leaves these scrolling methods out.
    beforeEach(() => {
      for (const method of ["scrollIntoView", "scrollTo", "scrollBy"]) {
        Object.defineProperty(Element.prototype, method, {
          configurable: true,
          value: vi.fn(),
        });
      }
    });

    afterEach(() => {
      for (const method of ["scrollIntoView", "scrollTo", "scrollBy"]) {
        Reflect.deleteProperty(Element.prototype, method);
      }
    });

    it("has a button for each day, in order", () => {
      render(gridOf(threeDays));

      const buttons = within(dayRow()).getAllByRole("button");
      expect(buttons).toHaveLength(3);
      expect(buttons[0]).toBe(
        screen.getByRole("button", { name: "Show Wed 20/01" })
      );
      expect(buttons[1]).toBe(
        screen.getByRole("button", { name: "Show Thu 21/01" })
      );
      expect(buttons[2]).toBe(
        screen.getByRole("button", { name: "Show Fri 22/01" })
      );
    });

    it("marks the first two days as the ones on screen", () => {
      render(gridOf(threeDays));

      expect(
        within(dayRow())
          .getAllByRole("button")
          .map((button) => button.getAttribute("aria-current"))
      ).toEqual(["true", "true", null]);
    });

    it.each([1, 2])("is left out when there are only %i days", (count) => {
      const { rerender } = render(gridOf(threeDays));
      dayRow();

      rerender(gridOf(threeDays.slice(0, count)));

      expect(screen.queryByRole("group", { name: "Days" })).toBeNull();
    });

    it("is left out when the grid does not scroll", () => {
      const { rerender } = render(gridOf(threeDays));
      dayRow();

      rerender(gridOf(threeDays, { scrolls: false }));

      expect(screen.queryByRole("group", { name: "Days" })).toBeNull();
    });

    it("leaves the marked time alone when a day is pressed", () => {
      const onChange = vi.fn();
      render(gridOf(threeDays, { onChange }));

      const button = screen.getByRole("button", { name: "Show Fri 22/01" });
      fireEvent.pointerDown(button, { button: 0, pointerType: "touch" });
      fireEvent.pointerUp(window, { pointerType: "touch" });
      fireEvent.click(button, { detail: 1 });

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("swiping a scrolling grid to other days", () => {
    const threeDays = ["2027-01-20", "2027-01-21", "2027-01-22"];
    const LEFT = -120;
    const RIGHT = 120;

    const gridOf = (
      props: Partial<Parameters<typeof AvailabilityGrid>[0]> = {}
    ) => (
      <AvailabilityGrid
        blocks={[]}
        cell={30}
        days={threeDays}
        label="Your availability"
        onChange={vi.fn()}
        rows={[540, 570, 600]}
        scrolls
        timeZone="Asia/Singapore"
        {...props}
      />
    );
    const renderSwipeable = () => {
      const calls = {
        onChange: vi.fn(),
        onNextDays: vi.fn(),
        onPreviousDays: vi.fn(),
      };
      render(gridOf(calls));

      return calls;
    };
    const dayRow = () => screen.getByRole("group", { name: "Days" });
    const firstCell = () => cell("Wed 20/01, 09:00 to 09:30");

    // jsdom has no layout. This makes everything 700px wide in a 300px window, `left` along.
    const scrolledTo = (left: number) => {
      vi.spyOn(Element.prototype, "scrollWidth", "get").mockReturnValue(700);
      vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(300);
      vi.spyOn(Element.prototype, "scrollLeft", "get").mockReturnValue(left);
    };

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("takes 50px sideways on the grid as a swipe, but not 49px", () => {
      const calls = renderSwipeable();

      swipe(firstCell(), -49);
      expect(calls.onNextDays).not.toHaveBeenCalled();

      swipe(firstCell(), -50);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
    });

    // Each ends with a real swipe, which must be the only one that counts.
    it.each([
      {
        touch: "a mostly vertical move",
        make: (touched: Element) => {
          swipe(touched, -80, 100);
        },
      },
      {
        touch: "a move as vertical as it is sideways",
        make: (touched: Element) => {
          swipe(touched, -80, -80);
        },
      },
      {
        touch: "a two-finger touch",
        make: (touched: Element) => {
          swipeWithTwoFingers(touched, LEFT);
        },
      },
      {
        touch: "a cancelled touch",
        make: (touched: Element) => {
          cancelledSwipe(touched, LEFT);
        },
      },
    ])("ignores $touch on the grid", ({ make }) => {
      const calls = renderSwipeable();

      make(firstCell());
      expect(calls.onNextDays).not.toHaveBeenCalled();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      swipe(firstCell(), LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
    });

    it("does nothing when swiped towards days that aren't there", () => {
      const onNextDays = vi.fn();
      const onChange = vi.fn();
      render(gridOf({ onChange, onNextDays }));

      swipeCell(firstCell(), RIGHT);
      expect(onNextDays).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();

      swipe(firstCell(), LEFT);
      expect(onNextDays).toHaveBeenCalledOnce();
    });

    it("changes days from the grid either way when every day fits", () => {
      const calls = renderSwipeable();
      const touched = cell("Wed 20/01, 09:00 to 09:30");

      swipeCell(touched, LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      swipeCell(touched, RIGHT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
      expect(calls.onPreviousDays).toHaveBeenCalledOnce();
      expect(calls.onChange).not.toHaveBeenCalled();
    });

    it("scrolls the grid on from its first days, and swipes back past them", () => {
      const calls = renderSwipeable();
      const touched = cell("Wed 20/01, 09:00 to 09:30");
      scrolledTo(0);

      swipeCell(touched, LEFT);
      expect(calls.onNextDays).not.toHaveBeenCalled();

      swipeCell(touched, RIGHT);
      expect(calls.onPreviousDays).toHaveBeenCalledOnce();
    });

    it("scrolls the grid back from its last days, and swipes on past them", () => {
      const calls = renderSwipeable();
      const touched = cell("Fri 22/01, 09:00 to 09:30");
      scrolledTo(400);

      swipeCell(touched, RIGHT);
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      swipeCell(touched, LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
    });

    it("stays on these days when a swipe only just reaches the last of them", () => {
      const calls = renderSwipeable();
      const touched = cell("Thu 21/01, 09:00 to 09:30");
      scrolledTo(200);

      swipeCell(touched, LEFT, () => {
        scrolledTo(400);
      });
      expect(calls.onNextDays).not.toHaveBeenCalled();

      swipeCell(touched, LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
    });

    it("paints a finger's drag down the grid without changing days", () => {
      const calls = renderSwipeable();
      const from = cell("Wed 20/01, 09:00 to 09:30");
      const to = cell("Wed 20/01, 10:00 to 10:30");
      Object.defineProperty(document, "elementFromPoint", {
        configurable: true,
        value: () => to,
      });

      fireEvent.pointerDown(from, { button: 0, pointerType: "touch" });
      touchDown(from);
      fireEvent.pointerMove(window, { pointerType: "touch" });
      fireEvent.pointerUp(window, { pointerType: "touch" });
      touchUp(from, -60, 90);

      expect(calls.onChange.mock.calls).toEqual([
        [[range("2027-01-20", "09:00", "10:30")]],
      ]);
      expect(calls.onNextDays).not.toHaveBeenCalled();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      swipeCell(from, LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
    });

    it.each([
      { count: 1, callback: "onPreviousDays" },
      { count: 2, callback: "onPreviousDays" },
      { count: 1, callback: "onNextDays" },
      { count: 2, callback: "onNextDays" },
    ])(
      "keeps the row of days for $count of them when given $callback",
      ({ count, callback }) => {
        render(
          gridOf({ days: threeDays.slice(0, count), [callback]: vi.fn() })
        );

        expect(
          within(dayRow())
            .getAllByRole("button")
            .map((button) => button.getAttribute("aria-current"))
        ).toEqual(Array.from({ length: count }, () => "true"));
      }
    );

    it("ignores swipes and leaves the row out when the grid does not scroll", () => {
      const calls = { onNextDays: vi.fn(), onPreviousDays: vi.fn() };
      const { rerender } = render(gridOf(calls));
      swipeCell(cell("Wed 20/01, 09:00 to 09:30"), LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();

      rerender(gridOf({ ...calls, scrolls: false }));
      swipeCell(cell("Wed 20/01, 09:00 to 09:30"), LEFT);
      swipeCell(cell("Wed 20/01, 09:00 to 09:30"), RIGHT);

      expect(screen.queryByRole("group", { name: "Days" })).toBeNull();
      expect(calls.onNextDays).toHaveBeenCalledOnce();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();
    });
  });

  describe("sliding the row of days to another week", () => {
    const WIDTH = 390;
    // Longer than any pause that could still count as part of one scroll.
    const LONG_AFTER = 2000;
    const previousDays = ["2027-01-13", "2027-01-14", "2027-01-15"];
    const days = ["2027-01-20", "2027-01-21", "2027-01-22"];
    const nextDays = ["2027-01-27", "2027-01-28", "2027-01-29"];

    let layout: ReturnType<typeof fakeSidewaysScroll>;
    const scrollEnd = Object.getOwnPropertyDescriptor(window, "onscrollend");

    const renderRow = ({ next = true, previous = true } = {}) => {
      const calls = {
        onChange: vi.fn(),
        onNextDays: vi.fn(),
        onPreviousDays: vi.fn(),
      };
      render(
        <AvailabilityGrid
          blocks={[]}
          cell={30}
          days={days}
          label="Your availability"
          nextDays={next ? nextDays : undefined}
          onChange={calls.onChange}
          onNextDays={next ? calls.onNextDays : undefined}
          onPreviousDays={previous ? calls.onPreviousDays : undefined}
          previousDays={previous ? previousDays : undefined}
          rows={[540, 570, 600]}
          scrolls
          timeZone="Asia/Singapore"
        />
      );

      return calls;
    };
    const dayRow = () => screen.getByRole("group", { name: "Days" });
    const wait = (ms: number) => {
      act(() => {
        vi.advanceTimersByTime(ms);
      });
    };
    const setScrollEndSupport = (supported: boolean) => {
      Reflect.deleteProperty(window, "onscrollend");

      if (supported) {
        Object.defineProperty(window, "onscrollend", {
          configurable: true,
          value: null,
          writable: true,
        });
      }
    };

    beforeEach(() => {
      vi.useFakeTimers();
      layout = fakeSidewaysScroll(WIDTH);
      setScrollEndSupport(true);
    });

    afterEach(() => {
      vi.useRealTimers();
      layout.restore();
      Reflect.deleteProperty(window, "onscrollend");

      if (scrollEnd !== undefined) {
        Object.defineProperty(window, "onscrollend", scrollEnd);
      }
    });

    it("lays the weeks either side around this one, for sight only", () => {
      renderRow();

      const before = within(dayRow()).getByText("13");
      const current = within(dayRow()).getByText("20");
      const after = within(dayRow()).getByText("27");

      expect(isInaccessible(before)).toBe(true);
      expect(isInaccessible(current)).toBe(false);
      expect(isInaccessible(after)).toBe(true);
      expect(before.compareDocumentPosition(current)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      );
      expect(current.compareDocumentPosition(after)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      );

      const buttons = within(dayRow()).getAllByRole("button");
      expect(
        buttons.map((button) => button.getAttribute("aria-label"))
      ).toEqual(["Show Wed 20/01", "Show Thu 21/01", "Show Fri 22/01"]);
      expect([
        ...dayRow().querySelectorAll("button, a[href], [tabindex]"),
      ]).toEqual(buttons);
    });

    it("leaves out a week it is not given", () => {
      renderRow({ previous: false });

      within(dayRow()).getByText("27");
      expect(within(dayRow()).queryByText("13")).toBeNull();
    });

    it("rests on this week, one page in when there is a week before it", () => {
      renderRow();

      expect(dayRow().scrollLeft).toBe(WIDTH);
    });

    it.each([
      { rest: "the next week", left: 780, previous: true, expected: [1, 0] },
      { rest: "the previous week", left: 0, previous: true, expected: [0, 1] },
      {
        rest: "the next week, with none before",
        left: 390,
        previous: false,
        expected: [1, 0],
      },
      {
        rest: "a few pixels short of the next week",
        left: 775,
        previous: true,
        expected: [1, 0],
      },
    ])(
      "asks for other days once, only when it rests on $rest",
      ({ expected, left, previous }) => {
        const calls = renderRow({ previous });

        scrollSideways(dayRow(), left + 100);
        scrollSideways(dayRow(), left);
        wait(LONG_AFTER);
        expect(calls.onNextDays).not.toHaveBeenCalled();
        expect(calls.onPreviousDays).not.toHaveBeenCalled();

        comeToRest(dayRow());
        wait(LONG_AFTER);
        expect([
          calls.onNextDays.mock.calls.length,
          calls.onPreviousDays.mock.calls.length,
        ]).toEqual(expected);
        expect(calls.onChange).not.toHaveBeenCalled();
      }
    );

    it("stays on this week when it comes back to rest on it", () => {
      const calls = renderRow({ next: false });

      scrollSideways(dayRow(), 100);
      scrollSideways(dayRow(), WIDTH);
      comeToRest(dayRow());
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      scrollSideways(dayRow(), 0);
      comeToRest(dayRow());
      expect(calls.onPreviousDays).toHaveBeenCalledOnce();
    });

    it("does nothing while it has no width", () => {
      const calls = renderRow();

      layout.setWidth(0);
      scrollSideways(dayRow(), 0);
      comeToRest(dayRow());
      expect(calls.onNextDays).not.toHaveBeenCalled();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      layout.setWidth(WIDTH);
      comeToRest(dayRow());
      expect(calls.onPreviousDays).toHaveBeenCalledOnce();
    });

    it("leaves a finger's swipe to the browser's own scrolling", () => {
      const calls = renderRow();

      swipe(dayRow(), -120);
      swipe(dayRow(), 120);

      expect(calls.onNextDays).not.toHaveBeenCalled();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();
    });

    it("takes a pause in scrolling as rest where the browser has no scrollend", () => {
      setScrollEndSupport(false);
      const calls = renderRow();

      for (const left of [450, 550, 650, 750, 780]) {
        scrollSideways(dayRow(), left);
        wait(16);
      }
      expect(calls.onNextDays).not.toHaveBeenCalled();

      wait(LONG_AFTER);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();
    });
  });
});
