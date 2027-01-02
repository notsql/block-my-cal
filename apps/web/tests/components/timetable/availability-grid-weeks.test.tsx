import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import type { Range } from "@/components/timetable/ranges";

import { stubPhone, stubPhoneWithMotion } from "../../stub-phone";
import {
  comeToRest,
  dayWidth,
  fakeSidewaysScroll,
  finishGlide,
  scrollSideways,
  scrollToRest,
  slidePages,
  swipeCell,
  touchDown,
  touchUp,
} from "../../swipe";

const WIDTH = 240;
// One day's step: 100px.
const DAY = dayWidth(WIDTH);
// Longer than any pause that could still count as part of one scroll.
const LONG_AFTER = 2000;
const TOUCH = {
  button: 0,
  isPrimary: true,
  pointerId: 1,
  pointerType: "touch",
};
const WEEKS = [
  ["2027-01-19", "2027-01-20", "2027-01-21"],
  ["2027-01-22", "2027-01-23", "2027-01-24"],
  ["2027-01-25", "2027-01-26", "2027-01-27"],
  ["2027-01-28", "2027-01-29", "2027-01-30"],
];
const MIDDLE_WEEK = ["Fri 22", "Sat 23", "Sun 24"];
const THREE_WEEKS = [
  "Tue 19",
  "Wed 20",
  "Thu 21",
  ...MIDDLE_WEEK,
  "Mon 25",
  "Tue 26",
  "Wed 27",
];

// Asia/Singapore runs 8 hours ahead of UTC all year.
const range = (day: string, from: string, to: string): Range => ({
  startsAt: new Date(`${day}T${from}:00+08:00`),
  endsAt: new Date(`${day}T${to}:00+08:00`),
});

const calls = {
  onChange: vi.fn(),
  onNextDays: vi.fn(),
  onPreviousDays: vi.fn(),
};

// The days a week at a time, as the screens that use the grid page through them.
const Weeks = ({
  blocks = [],
  opensAt,
}: {
  blocks?: Range[];
  opensAt: number;
}) => {
  const [page, setPage] = useState(opensAt);
  const nextDays = WEEKS[page + 1];
  const previousDays = WEEKS[page - 1];
  const showNext = () => {
    calls.onNextDays();
    setPage(page + 1);
  };
  const showPrevious = () => {
    calls.onPreviousDays();
    setPage(page - 1);
  };

  return (
    <>
      <button onClick={() => setPage(page - 1)} type="button">
        Back a week
      </button>
      <button onClick={() => setPage(page + 1)} type="button">
        On a week
      </button>
      <button onClick={() => setPage(WEEKS.length - 1)} type="button">
        Last week
      </button>
      <AvailabilityGrid
        blocks={blocks}
        cell={30}
        days={WEEKS[page] ?? []}
        label="Your availability"
        nextDays={nextDays}
        onChange={calls.onChange}
        onNextDays={nextDays && showNext}
        onPreviousDays={previousDays && showPrevious}
        previousDays={previousDays}
        rows={[540, 570, 600]}
        timeZone="Asia/Singapore"
      />
    </>
  );
};

const scroller = () => screen.getByRole("table").parentElement as HTMLElement;
const dayRow = () => screen.getByRole("group", { name: "Days" });
const cell = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const daysInGrid = () =>
  screen
    .getAllByRole("columnheader")
    .slice(1)
    .map((heading) => heading.textContent);
const labels = (buttons: HTMLElement[]) =>
  buttons.map((button) => button.getAttribute("aria-label"));
const daysOfWeek = () => labels(within(dayRow()).getAllByRole("button"));
const daysOnScreen = () =>
  labels(within(dayRow()).queryAllByRole("button", { current: true }));
const weeksAskedFor = () => ({
  next: calls.onNextDays.mock.calls.length,
  previous: calls.onPreviousDays.mock.calls.length,
});
const NONE = { next: 0, previous: 0 };
const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe("AvailabilityGrid's weeks on a phone", () => {
  let layout: ReturnType<typeof fakeSidewaysScroll>;

  beforeEach(() => {
    vi.useFakeTimers();
    stubPhoneWithMotion();
    layout = fakeSidewaysScroll(WIDTH);

    for (const call of Object.values(calls)) {
      call.mockReset();
    }
  });

  afterEach(() => {
    layout.restore();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe("side by side", () => {
    it("has the days either side in the grid with their marks, but not on a wide screen", () => {
      const blocks = [
        range("2027-01-21", "09:00", "09:30"),
        range("2027-01-25", "09:30", "10:00"),
      ];
      vi.unstubAllGlobals();
      const { unmount } = render(<Weeks blocks={blocks} opensAt={1} />);
      expect(screen.getAllByRole("columnheader")).toHaveLength(4);
      expect(
        screen.queryByRole("button", { name: "Mon 25/01, 09:30 to 10:00" })
      ).toBeNull();
      unmount();

      stubPhoneWithMotion();
      render(<Weeks blocks={blocks} opensAt={1} />);

      expect(daysInGrid()).toEqual(THREE_WEEKS);
      const pressed = screen.getAllByRole("button", { pressed: true });
      expect(labels(pressed).sort()).toEqual([
        "Mon 25/01, 09:30 to 10:00",
        "Thu 21/01, 09:00 to 09:30",
      ]);
    });

    it("moves between weeks with the arrow keys", () => {
      render(<Weeks opensAt={1} />);
      const sunday = cell("Sun 24/01, 09:00 to 09:30");

      act(() => sunday.focus());
      fireEvent.keyDown(sunday, { key: "ArrowRight" });

      expect(document.activeElement).toBe(cell("Mon 25/01, 09:00 to 09:30"));
    });

    it("marks a time tapped in another week without going to that week", () => {
      render(<Weeks opensAt={1} />);
      const target = cell("Mon 25/01, 09:00 to 09:30");

      fireEvent.pointerDown(target, TOUCH);
      touchDown(target);
      fireEvent.pointerUp(target, TOUCH);
      touchUp(target, 0);
      fireEvent.click(target, { detail: 1 });
      wait(LONG_AFTER);

      expect(calls.onChange).toHaveBeenCalledExactlyOnceWith([
        range("2027-01-25", "09:00", "09:30"),
      ]);
      expect(weeksAskedFor()).toEqual(NONE);
    });

    it("opens at this week's first day, past the days before it", () => {
      render(<Weeks opensAt={1} />);

      expect(scroller().scrollLeft).toBe(3 * DAY);
      expect(daysOnScreen()).toEqual(["Show Fri 22/01", "Show Sat 23/01"]);
    });
  });

  describe("in the row of days", () => {
    it("marks only this week's days that are on screen", () => {
      render(<Weeks opensAt={1} />);

      scrollSideways(scroller(), 5 * DAY);

      expect(daysOnScreen()).toEqual(["Show Sun 24/01"]);
    });

    it("scrolls the grid to the day pressed", () => {
      render(<Weeks opensAt={1} />);

      press("Show Sun 24/01");

      expect(layout.glidesOf(scroller())).toEqual([
        { behavior: "smooth", from: 3 * DAY, left: 5 * DAY },
      ]);
    });
  });

  describe("coming to rest", () => {
    it.each([
      { way: "after", left: 6 * DAY, expected: { next: 1, previous: 0 } },
      { way: "before", left: DAY, expected: { next: 0, previous: 1 } },
    ])(
      "asks once for the week $way, only when none of this week's days is left on screen",
      ({ expected, left }) => {
        render(<Weeks opensAt={1} />);
        const nearer = left > 3 * DAY ? left - DAY : left + DAY;

        // One of this week's days and one of the other's.
        scrollToRest(scroller(), nearer);
        wait(LONG_AFTER);
        expect(weeksAskedFor()).toEqual(NONE);

        scrollSideways(scroller(), left);
        wait(LONG_AFTER);
        expect(weeksAskedFor()).toEqual(NONE);

        comeToRest(scroller());
        wait(LONG_AFTER);
        expect(weeksAskedFor()).toEqual(expected);
      }
    );

    it("takes a pause in scrolling as rest where the browser has no scrollend", () => {
      layout.setScrollEndSupport(false);
      render(<Weeks opensAt={1} />);

      for (const left of [4, 5, 6, 6.5, 7]) {
        scrollSideways(scroller(), left * DAY);
        wait(100);
      }
      expect(weeksAskedFor()).toEqual(NONE);

      wait(LONG_AFTER);
      expect(weeksAskedFor()).toEqual({ next: 1, previous: 0 });
    });

    it("waits for the finger to lift", () => {
      render(<Weeks opensAt={1} />);

      touchDown(scroller());
      scrollToRest(scroller(), 6 * DAY);
      wait(LONG_AFTER);
      expect(weeksAskedFor()).toEqual(NONE);

      touchUp(scroller(), -3 * DAY);
      comeToRest(scroller());
      wait(LONG_AFTER);
      expect(weeksAskedFor()).toEqual({ next: 1, previous: 0 });
    });

    it("neither marks nor asks for anything when a finger moves without scrolling", () => {
      render(<Weeks opensAt={1} />);
      const from = cell("Fri 22/01, 09:00 to 09:30");
      const to = cell("Fri 22/01, 10:00 to 10:30");
      vi.spyOn(document, "elementFromPoint").mockReturnValue(to);

      swipeCell(from, -120);
      swipeCell(from, 120);
      // Down the grid, wandering sideways.
      const lifted = { ...TOUCH, clientX: -60, clientY: 90 };
      fireEvent.pointerDown(from, TOUCH);
      touchDown(from);
      fireEvent.pointerMove(from, lifted);
      fireEvent.pointerUp(from, lifted);
      touchUp(from, -60, 90);
      wait(LONG_AFTER);

      expect(weeksAskedFor()).toEqual(NONE);
      expect(calls.onChange).not.toHaveBeenCalled();
    });
  });

  describe("once the week has changed", () => {
    it.each([
      {
        way: "on",
        opensAt: 1,
        rest: 7 * DAY,
        left: 4 * DAY,
        onScreen: ["Show Tue 26/01", "Show Wed 27/01"],
        expected: { next: 1, previous: 0 },
      },
      {
        way: "back",
        opensAt: 2,
        rest: DAY,
        left: 4 * DAY,
        onScreen: ["Show Sat 23/01", "Show Sun 24/01"],
        expected: { next: 0, previous: 1 },
      },
    ])(
      "keeps the same days on screen after scrolling $way to it",
      ({ expected, left, onScreen, opensAt, rest }) => {
        render(<Weeks opensAt={opensAt} />);

        scrollToRest(scroller(), rest);

        expect(daysOnScreen()).toEqual(onScreen);
        expect(scroller().scrollLeft).toBe(left);
        expect(
          layout
            .glidesOf(scroller())
            .filter(({ behavior }) => behavior === "smooth")
        ).toEqual([]);

        // Putting it there is a scroll of its own, which must not move the week on again.
        finishGlide(scroller());
        wait(LONG_AFTER);
        expect(scroller().scrollLeft).toBe(left);
        expect(weeksAskedFor()).toEqual(expected);
      }
    );

    it.each([
      {
        how: "on with the toolbar",
        move: () => press("On a week"),
        glide: { from: DAY, left: 3 * DAY },
        onScreen: ["Show Mon 25/01", "Show Tue 26/01"],
        expected: NONE,
      },
      {
        how: "back with the toolbar",
        move: () => press("Back a week"),
        glide: { from: 4 * DAY, left: 0 },
        onScreen: ["Show Tue 19/01", "Show Wed 20/01"],
        expected: NONE,
      },
      {
        how: "on with the row of days",
        move: () => slidePages(dayRow(), 1),
        glide: { from: DAY, left: 3 * DAY },
        onScreen: ["Show Mon 25/01", "Show Tue 26/01"],
        expected: { next: 1, previous: 0 },
      },
    ])(
      "glides from the day on screen to the week's first when moved $how",
      ({ expected, glide, move, onScreen }) => {
        render(<Weeks opensAt={1} />);
        scrollToRest(scroller(), 4 * DAY);

        move();
        expect(layout.glidesOf(scroller())).toEqual([
          { behavior: "smooth", ...glide },
        ]);

        finishGlide(scroller());
        wait(LONG_AFTER);
        expect(daysOnScreen()).toEqual(onScreen);
        expect(weeksAskedFor()).toEqual(expected);
      }
    );

    it("goes there at once for someone who prefers reduced motion", () => {
      stubPhone();
      render(<Weeks opensAt={1} />);

      press("On a week");

      expect(layout.glidesOf(scroller())).toEqual([
        { behavior: "instant", from: 0, left: 3 * DAY },
      ]);
    });

    it("goes there at once when the days on screen are no longer in the grid", () => {
      render(<Weeks opensAt={0} />);

      press("Last week");

      expect(daysOfWeek()[0]).toBe("Show Thu 28/01");
      expect(scroller().scrollLeft).toBe(3 * DAY);
      expect(
        layout
          .glidesOf(scroller())
          .filter(({ behavior }) => behavior === "smooth")
      ).toEqual([]);
    });
  });
});
