import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import {
  act,
  fireEvent,
  isInaccessible,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FormatProvider } from "@/components/format-provider";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { rowStarts } from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";

import { blockTimes } from "../../block-times";
import {
  applyColumnStyles,
  gridWidths,
  pinnedCopy,
  pinnedWidths,
} from "../../column-widths";
import { stubPhone } from "../../stub-phone";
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
    screen.getByRole("columnheader", { name: "Wed 20" });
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
      expect(blockTimes()).toEqual({
        "Wed 20/01, 09:00 to 09:30": "09:00 – 09:30",
        "Wed 20/01, 10:00 to 10:30": "10:00 – 10:30",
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

    describe.each(["wide", "phone"])("on a %s screen", (size) => {
      beforeEach(() => {
        if (size === "phone") {
          stubPhone();
        }
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it("has the day's button in its heading, and none on a day with nothing offered", () => {
        const onChange = renderGrid([], offered);

        const offeredDay = screen.getByRole("columnheader", { name: "Wed 20" });
        const emptyDay = screen.getByRole("columnheader", { name: "Thu 21" });
        expect(within(emptyDay).queryByRole("button")).toBeNull();

        fireEvent.click(
          within(offeredDay).getByRole("button", {
            name: "Wed 20/01, pick all",
          })
        );
        expect(onChange).toHaveBeenCalledWith(offered);
      });
    });

    describe("from a phone's pinned headings", () => {
      const tapPinned = (date: string) => {
        fireEvent.click(within(pinnedCopy()).getByText(date));
      };

      beforeEach(() => {
        stubPhone();
      });

      afterEach(() => {
        vi.unstubAllGlobals();
      });

      it("picks a whole day with a tap, but nothing on a day with nothing offered", () => {
        const onChange = renderGrid([], offered);

        tapPinned("21");
        expect(onChange).not.toHaveBeenCalled();

        tapPinned("20");
        expect(onChange.mock.calls).toEqual([[offered]]);
      });

      it("clears a day whose offered times are all picked", () => {
        const onChange = renderGrid(offered, offered);

        tapPinned("20");

        expect(onChange.mock.calls).toEqual([[[]]]);
      });

      it("stays hidden from assistive tech and out of the tab order", () => {
        renderGrid([], offered);

        const pinned = pinnedCopy();
        const tabStops = [
          ...pinned.querySelectorAll<HTMLElement>("a, button, [tabindex]"),
        ].filter((element) => element.tabIndex >= 0);
        expect(isInaccessible(pinned)).toBe(true);
        expect(tabStops).toEqual([]);
      });
    });
  });

  describe("laying out its days, times and blocks", () => {
    const WED = "2027-01-20";
    const THU = "2027-01-21";

    const gridOf = (
      props: Partial<Parameters<typeof AvailabilityGrid>[0]> = {}
    ) => (
      <AvailabilityGrid
        blocks={[]}
        cell={30}
        days={[WED, THU]}
        label="Your availability"
        onChange={vi.fn()}
        rows={[540, 570, 600]}
        timeZone="Asia/Singapore"
        {...props}
      />
    );
    const inFormat = (
      timeFormat: "12h" | "24h",
      props: Partial<Parameters<typeof AvailabilityGrid>[0]> = {}
    ) => (
      <FormatProvider preferences={{ ...DEFAULT_PREFERENCES, timeFormat }}>
        {gridOf(props)}
      </FormatProvider>
    );
    const showOn = (size: "phone" | "wide") => {
      if (size === "phone") {
        stubPhone();
      }
    };
    const press = (name: string) => {
      fireEvent.click(screen.getByRole("button", { name }));
    };

    const rowNames = () =>
      screen.getAllByRole("rowheader").map((heading) => heading.textContent);

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      {
        size: "wide",
        timeFormat: "24h",
        painted: [
          "00:00",
          "08:00",
          "08:30",
          "08:40",
          "12:00",
          "12:30",
          "13:00",
          "23:00",
        ],
        midnightCell: "Wed 20/01, 00:00 to 00:30",
      },
      {
        size: "wide",
        timeFormat: "12h",
        painted: [
          "12 am",
          "8 am",
          "8:30 am",
          "8:40 am",
          "12 pm",
          "12:30 pm",
          "1 pm",
          "11 pm",
        ],
        midnightCell: "Wed 20/01, 12:00 am to 12:30 am",
      },
      {
        size: "phone",
        timeFormat: "24h",
        painted: [
          "00:00",
          "08:00",
          "08:30",
          "08:40",
          "12:00",
          "12:30",
          "13:00",
          "23:00",
        ],
        midnightCell: "Wed 20/01, 00:00 to 00:30",
      },
      {
        size: "phone",
        timeFormat: "12h",
        painted: [
          "12 am",
          "8 am",
          "8:30 am",
          "8:40 am",
          "12 pm",
          "12:30 pm",
          "1 pm",
          "11 pm",
        ],
        midnightCell: "Wed 20/01, 12:00 am to 12:30 am",
      },
    ] as const)(
      "labels its rows by the $timeFormat clock on a $size screen",
      ({ size, timeFormat, painted, midnightCell }) => {
        showOn(size);
        render(
          inFormat(timeFormat, {
            rows: [0, 480, 510, 520, 720, 750, 780, 1380],
          })
        );
        expect(rowNames()).toEqual(painted);
        cell(midnightCell);
      }
    );

    it.each(["wide", "phone"] as const)(
      "labels rows by the 12-hour clock when picking on a %s screen, each with a button for every day",
      (size) => {
        showOn(size);
        const onChange = vi.fn();
        const offered = [
          range(WED, "08:00", "09:00"),
          range(THU, "08:00", "09:00"),
        ];
        const props = { offered, onChange, rows: [0, 480, 510] };

        const { rerender } = render(inFormat("12h", props));
        expect(rowNames().slice(0, 2)).toEqual(["12 am", "8 am"]);
        press("8 am, pick every day");
        press("8:30 am, pick every day");
        expect(onChange.mock.calls).toEqual([
          [[range(WED, "08:00", "08:30"), range(THU, "08:00", "08:30")]],
          [[range(WED, "08:30", "09:00"), range(THU, "08:30", "09:00")]],
        ]);

        rerender(inFormat("12h", { ...props, blocks: offered }));
        press("8 am, clear every day");
        expect(onChange).toHaveBeenLastCalledWith([
          range(WED, "08:30", "09:00"),
          range(THU, "08:30", "09:00"),
        ]);
      }
    );

    it("widens the time column only for 12-hour times off the hour, pinned headings included", () => {
      applyColumnStyles();
      stubPhone();
      const days = [WED, THU, "2027-01-22"];
      const uneven = { cell: 40, days, rows: [520, 560, 600] };

      const { rerender } = render(inFormat("24h", { days }));
      const narrow = gridWidths();
      expect(pinnedWidths()).toEqual(narrow);

      rerender(inFormat("12h", { days }));
      expect(gridWidths()).toEqual(narrow);
      expect(pinnedWidths()).toEqual(narrow);

      rerender(inFormat("12h", uneven));
      expect(gridWidths()[0]).toBeGreaterThan(narrow[0] ?? Number.NaN);
      expect(pinnedWidths()).toEqual(gridWidths());

      rerender(inFormat("24h", uneven));
      expect(gridWidths()).toEqual(narrow);
      expect(pinnedWidths()).toEqual(narrow);
    });

    it.each([
      { timeFormat: "12h", rows: "hourly", cell: 30 },
      { timeFormat: "12h", rows: "uneven", cell: 40 },
      { timeFormat: "24h", rows: "hourly", cell: 30 },
      { timeFormat: "24h", rows: "uneven", cell: 40 },
    ] as const)(
      "has the same columns picking as painting, with $rows rows on the $timeFormat clock",
      ({ cell: minutes, timeFormat }) => {
        applyColumnStyles();
        stubPhone();
        const props = {
          cell: minutes,
          days: [WED, THU, "2027-01-22"],
          rows: [540, 540 + minutes],
        };

        const { rerender } = render(inFormat(timeFormat, props));
        const painting = gridWidths();
        rerender(
          inFormat(timeFormat, {
            ...props,
            offered: [range(WED, "09:00", "10:20")],
          })
        );

        expect(gridWidths()).toEqual(painting);
        expect(pinnedWidths()).toEqual(painting);
      }
    );

    it.each(["dmy", "ymd"] as const)(
      "heads a phone's days by weekday and day of the month for someone using %s dates, painting or picking",
      (dateFormat) => {
        stubPhone();
        const inDates = (offered?: Range[]) => (
          <FormatProvider preferences={{ ...DEFAULT_PREFERENCES, dateFormat }}>
            {gridOf({ offered })}
          </FormatProvider>
        );
        const headings = () =>
          screen
            .getAllByRole("columnheader")
            .map((heading) => heading.textContent);

        const pinnedHeadings = () =>
          within(pinnedCopy())
            .getAllByRole("cell", { hidden: true })
            .map((heading) => heading.textContent);

        const { rerender } = render(inDates());
        expect(headings()).toEqual(["Time", "Wed 20", "Thu 21"]);
        expect(pinnedHeadings()).toEqual(["", "Wed 20", "Thu 21"]);

        rerender(inDates([range(WED, "09:00", "10:00")]));
        expect(headings()).toEqual(["Time", "Wed 20", "Thu 21"]);
        expect(pinnedHeadings()).toEqual(["", "Wed 20", "Thu 21"]);
      }
    );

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

    it.each([
      {
        size: "wide",
        timeFormat: "24h",
        first: "Wed 20/01, 09:00 to 09:30",
        last: "Wed 20/01, 10:00 to 10:30",
        times: ["09:00 – 09:30", "09:00 – 10:30"],
      },
      {
        size: "phone",
        timeFormat: "24h",
        first: "Wed 20/01, 09:00 to 09:30",
        last: "Wed 20/01, 10:00 to 10:30",
        times: ["09:00 – 09:30", "09:00 – 10:30"],
      },
      {
        size: "phone",
        timeFormat: "12h",
        first: "Wed 20/01, 9:00 am to 9:30 am",
        last: "Wed 20/01, 10:00 am to 10:30 am",
        times: ["9:00 am – 9:30 am", "9:00 am – 10:30 am"],
      },
    ] as const)(
      "updates the times during a drag that marks, on a $size screen and the $timeFormat clock",
      ({ first, last, size, timeFormat, times }) => {
        showOn(size);
        const onChange = vi.fn();
        render(inFormat(timeFormat, { onChange }));

        fireEvent.pointerDown(cell(first), { button: 0, pointerType: "mouse" });
        expect(blockTimes()).toEqual({ [first]: times[0] });

        fireEvent.pointerEnter(cell(last), { pointerType: "mouse" });
        expect(blockTimes()).toEqual({ [first]: times[1] });
        expect(onChange).not.toHaveBeenCalled();
      }
    );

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
        { size: "wide", timeZone: "Asia/Singapore", today: "Sun 10" },
        { size: "wide", timeZone: "America/New_York", today: "Sat 9" },
        { size: "phone", timeZone: "Asia/Singapore", today: "Sun 10" },
        { size: "phone", timeZone: "America/New_York", today: "Sat 9" },
      ] as const)(
        "marks only $today as today in $timeZone on a $size screen, painting or picking",
        ({ size, timeZone, today }) => {
          showOn(size);
          const { rerender } = render(gridOf({ days, timeZone }));
          expect(todays()).toEqual([today]);

          rerender(gridOf({ days, offered: [], timeZone }));
          expect(todays()).toEqual([today]);
        }
      );

      it("picks out today's date in a phone's pinned headings as a wide screen does", () => {
        const { unmount } = render(gridOf({ days }));
        const wide = within(screen.getByRole("table"));
        const today = wide.getByText("10").className;
        const otherDay = wide.getByText("11").className;
        expect(today).not.toBe(otherDay);
        unmount();

        stubPhone();
        render(gridOf({ days }));

        const pinned = within(pinnedCopy());
        expect(pinned.getByText("10").className).toBe(today);
        expect(pinned.getByText("11").className).toBe(otherDay);
      });

      it("marks no day when today is not shown", () => {
        const { rerender } = render(gridOf({ days }));
        expect(todays()).toHaveLength(1);

        rerender(gridOf({ days: [WED, THU] }));
        expect(todays()).toEqual([]);
      });
    });

    it.each(["wide", "phone"] as const)(
      "writes the times of each picked block on a %s screen",
      (size) => {
        showOn(size);
        const blocks = [
          range(WED, "09:00", "10:00"),
          range(THU, "10:00", "10:30"),
        ];
        render(
          gridOf({ blocks, offered: [...blocks, range(THU, "09:00", "09:30")] })
        );

        expect(blockTimes()).toEqual({
          "Wed 20/01, 09:00 to 09:30": "09:00 – 10:00",
          "Thu 21/01, 10:00 to 10:30": "10:00 – 10:30",
        });
      }
    );
  });

  describe("the row of days above a painting grid on a phone", () => {
    const threeDays = ["2027-01-20", "2027-01-21", "2027-01-22"];

    const gridOf = (days: string[], { onChange = vi.fn() } = {}) => (
      <AvailabilityGrid
        blocks={[]}
        cell={30}
        days={days}
        label="Your availability"
        onChange={onChange}
        rows={[540, 570, 600]}
        timeZone="Asia/Singapore"
      />
    );
    const dayRow = () => screen.getByRole("group", { name: "Days" });

    // jsdom has no layout, so it leaves these scrolling methods out.
    beforeEach(() => {
      stubPhone();

      for (const method of ["scrollIntoView", "scrollTo", "scrollBy"]) {
        Object.defineProperty(Element.prototype, method, {
          configurable: true,
          value: vi.fn(),
        });
      }
    });

    afterEach(() => {
      vi.unstubAllGlobals();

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

  describe("swiping the grid to other days on a phone", () => {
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

    beforeEach(() => {
      stubPhone();
    });

    afterEach(() => {
      vi.unstubAllGlobals();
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

    it("shows two days at a time and changes days with a swipe when picking too", () => {
      const calls = {
        onChange: vi.fn(),
        onNextDays: vi.fn(),
        onPreviousDays: vi.fn(),
      };
      render(
        gridOf({ ...calls, offered: [range("2027-01-20", "09:00", "10:30")] })
      );
      expect(
        within(dayRow())
          .getAllByRole("button")
          .map((button) => button.getAttribute("aria-current"))
      ).toEqual(["true", "true", null]);

      swipeCell(firstCell(), LEFT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
      expect(calls.onPreviousDays).not.toHaveBeenCalled();

      swipeCell(firstCell(), RIGHT);
      expect(calls.onNextDays).toHaveBeenCalledOnce();
      expect(calls.onPreviousDays).toHaveBeenCalledOnce();
      expect(calls.onChange).not.toHaveBeenCalled();
    });
  });

  describe("sliding the row of days to another week on a phone", () => {
    const WIDTH = 390;
    // Longer than any pause that could still count as part of one scroll.
    const LONG_AFTER = 2000;
    const previousDays = ["2027-01-13", "2027-01-14", "2027-01-15"];
    const days = ["2027-01-20", "2027-01-21", "2027-01-22"];
    const nextDays = ["2027-01-27", "2027-01-28", "2027-01-29"];

    let layout: ReturnType<typeof fakeSidewaysScroll>;
    const scrollEnd = Object.getOwnPropertyDescriptor(window, "onscrollend");

    const renderRow = ({
      next = true,
      offered,
      previous = true,
    }: {
      next?: boolean;
      offered?: Range[];
      previous?: boolean;
    } = {}) => {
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
          offered={offered}
          onChange={calls.onChange}
          onNextDays={next ? calls.onNextDays : undefined}
          onPreviousDays={previous ? calls.onPreviousDays : undefined}
          previousDays={previous ? previousDays : undefined}
          rows={[540, 570, 600]}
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
      stubPhone();
      vi.useFakeTimers();
      layout = fakeSidewaysScroll(WIDTH);
      setScrollEndSupport(true);
    });

    afterEach(() => {
      vi.unstubAllGlobals();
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

    it("slides to the weeks either side when picking too", () => {
      const calls = renderRow({
        offered: [range("2027-01-20", "09:00", "10:30")],
      });
      within(dayRow()).getByText("13");
      within(dayRow()).getByText("27");

      scrollSideways(dayRow(), 2 * WIDTH);
      comeToRest(dayRow());
      expect(calls.onNextDays).toHaveBeenCalledOnce();

      scrollSideways(dayRow(), 0);
      comeToRest(dayRow());
      expect(calls.onPreviousDays).toHaveBeenCalledOnce();
      expect(calls.onChange).not.toHaveBeenCalled();
    });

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
