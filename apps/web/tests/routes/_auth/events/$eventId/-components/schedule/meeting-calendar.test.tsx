import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MeetingCalendar } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-calendar";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../../render-with-router";
import { stubPhone } from "../../../../../../stub-phone";
import {
  comeToRest,
  fakeSidewaysScroll,
  scrollByFinger,
  scrollSideways,
  slidePages,
  swipe,
  touchDown,
  touchUp,
} from "../../../../../../swipe";
import { eventFixture } from "../event-fixture";
import { meetingFixture, teams } from "./meeting-fixture";

vi.mock("@/utils/orpc", () => {
  const mutation = () => ({
    mutationOptions: (options: object) => options,
  });

  return {
    orpc: {
      meeting: {
        cancel: mutation(),
        release: mutation(),
        list: { key: () => ["meeting", "list"] },
        listMine: { key: () => ["meeting", "listMine"] },
      },
      meetingEdit: { reassign: mutation() },
      form: {
        get: {
          queryOptions: ({ input }: { input: unknown }) => ({
            queryKey: ["form", "get", input],
            queryFn: () => Promise.resolve([]),
          }),
        },
      },
      guest: {
        answers: {
          queryOptions: ({ input }: { input: unknown }) => ({
            queryKey: ["guest", "answers", input],
            queryFn: () => Promise.resolve([]),
          }),
        },
        list: { key: () => ["guest", "list"] },
      },
    },
  };
});

const NAME = "Sat 09/01 10:00–10:30";
const ALAN = /Alan Turing/u;
const ANY_ACTIONS = /Meeting actions/u;
const OLD_DATE_RANGE = /\d{2}\/\d{2} – \d{2}\/\d{2}/u;
const FIRST_WEEK = [
  "Sat 9",
  "Sun 10",
  "Mon 11",
  "Tue 12",
  "Wed 13",
  "Thu 14",
  "Fri 15",
];
const SECOND_WEEK = [
  "Sat 16",
  "Sun 17",
  "Mon 18",
  "Tue 19",
  "Wed 20",
  "Thu 21",
  "Fri 22",
];
// The event ends on 23/01/2027, so its third week is one day long.
const LAST_WEEK = ["Sat 23"];

// 18/01/2027, in the event's second week.
const later = meetingFixture({
  id: "mtg_01jh0000000000000000000002",
  startsAt: new Date("2027-01-18T06:00:00Z"),
  endsAt: new Date("2027-01-18T06:30:00Z"),
  guests: [
    {
      acceptedAt: null,
      email: "alan@example.com",
      id: "gst_01jh0000000000000000000002",
      name: "Alan Turing",
    },
  ],
});

const renderCalendar = (
  meetings: Meeting[] = [meetingFixture(), later],
  event = eventFixture()
) =>
  renderWithRouter(
    <MeetingCalendar event={event} meetings={meetings} teams={teams} />
  );

const findGrid = () =>
  screen.findByRole("table", { name: "Meetings by day and time" });

// The days across the top, after the time column's own heading.
const daysShown = () =>
  screen
    .getAllByRole("columnheader")
    .slice(1)
    .map((heading) => heading.textContent);

const timesShown = () =>
  screen.getAllByRole("rowheader").map((heading) => heading.textContent);

// The day and time heading the cell a meeting is in.
const placeOf = (block: HTMLElement) => {
  const row = block.closest("tr");
  const column = [...(row?.children ?? [])].indexOf(
    block.closest("td") as Element
  );

  return {
    day: screen.getAllByRole("columnheader")[column]?.textContent,
    time: row?.querySelector("th")?.textContent,
  };
};

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

describe("MeetingCalendar", () => {
  // Before the event, so it opens on its first days unless a test says otherwise.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-28T04:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("puts each meeting in its day's column on its time's row", async () => {
    renderCalendar();

    const grid = await findGrid();
    const block = within(grid).getByRole("button", {
      name: `Grace Hopper, ${NAME}`,
    });

    expect(placeOf(block)).toEqual({ day: "Sat 9", time: "10:00" });
  });

  it("shows every meeting that starts at the same time", async () => {
    const [guest] = later.guests;
    const together = meetingFixture({
      id: "mtg_01jh0000000000000000000003",
      guests: guest ? [guest] : [],
    });
    renderCalendar([meetingFixture(), together]);

    await findGrid();
    for (const name of [`Grace Hopper, ${NAME}`, `Alan Turing, ${NAME}`]) {
      expect(placeOf(screen.getByRole("button", { name }))).toEqual({
        day: "Sat 9",
        time: "10:00",
      });
    }
  });

  it("has no buttons in the table but its meetings", async () => {
    renderCalendar();

    const grid = await findGrid();
    expect(daysShown()).toEqual(FIRST_WEEK);
    expect(within(grid).getAllByRole("button")).toEqual([
      within(grid).getByRole("button", { name: `Grace Hopper, ${NAME}` }),
    ]);
  });

  it("pages through the event a week at a time", async () => {
    renderCalendar();

    await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` });
    expect(screen.queryByRole("button", { name: ALAN })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    const block = await screen.findByRole("button", {
      name: "Alan Turing, Mon 18/01 14:00–14:30",
    });
    expect(placeOf(block)).toEqual({ day: "Mon 18", time: "14:00" });
    expect(daysShown()).toEqual(SECOND_WEEK);
  });

  it("goes no further than the event's first and last days", async () => {
    renderCalendar();

    await findGrid();
    expect(daysShown()).toEqual(FIRST_WEEK);
    expect(isDisabled("Previous days")).toBe(true);
    expect(isDisabled("Next days")).toBe(false);

    press("Next days");
    expect(isDisabled("Previous days")).toBe(false);
    expect(isDisabled("Next days")).toBe(false);

    press("Next days");
    expect(daysShown()).toEqual(LAST_WEEK);
    expect(isDisabled("Previous days")).toBe(false);
    expect(isDisabled("Next days")).toBe(true);

    press("Previous days");
    expect(daysShown()).toEqual(SECOND_WEEK);
  });

  it("names the month of the days shown, not their dates", async () => {
    renderCalendar();

    await findGrid();
    screen.getByText("January 2027");
    expect(screen.queryByText(OLD_DATE_RANGE)).toBeNull();
  });

  it("names both months when the days run from one into the next", async () => {
    renderCalendar(
      [],
      eventFixture({ startsOn: "2027-01-28", endsOn: "2027-02-10" })
    );

    await findGrid();
    screen.getByText("January – February 2027");

    press("Next days");
    screen.getByText("February 2027");
  });

  describe("on a known day", () => {
    beforeEach(() => {
      vi.setSystemTime(new Date("2027-01-09T17:00:00Z"));
    });

    // One moment, two dates: whatever zone the tests run in, one of these differs from it.
    it.each([
      { timeZone: "Asia/Singapore", today: "Sun 10" },
      { timeZone: "America/New_York", today: "Sat 9" },
    ])(
      "marks only $today as today in $timeZone",
      async ({ timeZone, today }) => {
        renderCalendar([], eventFixture({ timeZone }));

        await findGrid();
        const todays = () =>
          screen
            .getAllByRole("columnheader")
            .filter(
              (heading) => heading.getAttribute("aria-current") === "date"
            )
            .map((heading) => heading.textContent);
        expect(todays()).toEqual([today]);

        press("Next days");
        expect(todays()).toEqual([]);
      }
    );
  });

  describe("opening on today", () => {
    it("opens on the week with today in it, and pages on from there", async () => {
      vi.setSystemTime(new Date("2027-01-18T04:00:00Z"));
      renderCalendar();

      await findGrid();
      expect(daysShown()).toEqual(SECOND_WEEK);

      press("Previous days");
      expect(daysShown()).toEqual(FIRST_WEEK);

      press("Next days");
      press("Next days");
      expect(daysShown()).toEqual(LAST_WEEK);
    });

    // One moment, two dates: the 16th in Singapore but still the 15th in New York.
    it("goes by the date in the event's time zone", async () => {
      vi.setSystemTime(new Date("2027-01-15T17:00:00Z"));
      const { unmount } = renderCalendar(
        [],
        eventFixture({ timeZone: "Asia/Singapore" })
      );

      await findGrid();
      expect(daysShown()).toEqual(SECOND_WEEK);
      unmount();

      renderCalendar([], eventFixture({ timeZone: "America/New_York" }));

      await findGrid();
      expect(daysShown()).toEqual(FIRST_WEEK);
    });

    it("opens on the event's last day, but on its first week once it is over", async () => {
      vi.setSystemTime(new Date("2027-01-23T04:00:00Z"));
      const { unmount } = renderCalendar();

      await findGrid();
      expect(daysShown()).toEqual(LAST_WEEK);
      unmount();

      vi.setSystemTime(new Date("2027-01-24T04:00:00Z"));
      renderCalendar();

      await findGrid();
      expect(daysShown()).toEqual(FIRST_WEEK);
    });

    it("opens on today however long ago an event with no end date began", async () => {
      vi.setSystemTime(new Date("2027-03-01T04:00:00Z"));
      renderCalendar([], eventFixture({ endsOn: null }));

      await findGrid();
      expect(daysShown()).toEqual([
        "Sat 27",
        "Sun 28",
        "Mon 1",
        "Tue 2",
        "Wed 3",
        "Thu 4",
        "Fri 5",
      ]);
    });
  });

  it("opens a meeting's details and actions", async () => {
    renderCalendar();

    fireEvent.click(
      await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` })
    );

    const details = await screen.findByRole("dialog", { name: NAME });
    within(details).getByText("Hedy Lamarr");
    within(details).getByText("Software");
    within(details).getByRole("button", { name: `Meeting actions, ${NAME}` });
  });

  it("only shows hosts the details", async () => {
    renderCalendar(undefined, eventFixture({ role: "host" }));

    fireEvent.click(
      await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` })
    );

    const details = await screen.findByRole("dialog", { name: NAME });
    expect(
      within(details).queryByRole("button", { name: ANY_ACTIONS })
    ).toBeNull();
  });

  it("writes days and times the way the person chose", async () => {
    renderWithPreferences(
      <MeetingCalendar
        event={eventFixture()}
        meetings={[meetingFixture(), later]}
        teams={teams}
      />,
      { dateFormat: "mdy", timeFormat: "12h" }
    );

    await screen.findByRole("button", {
      name: "Grace Hopper, Sat 01/09 10:00 am–10:30 am",
    });
    expect(daysShown()).toEqual(FIRST_WEEK);
    screen.getByRole("rowheader", { name: "10 am" });
    // Half hours keep a label for screen readers.
    screen.getByRole("rowheader", { name: "10:30 am" });
  });

  it("shows working hours, or every hour once a meeting falls outside them", async () => {
    const early = meetingFixture({
      startsAt: new Date("2027-01-08T22:00:00Z"),
      endsAt: new Date("2027-01-08T22:30:00Z"),
    });
    const calendarOf = (meeting: Meeting) => (
      <MeetingCalendar
        event={eventFixture()}
        meetings={[meeting]}
        teams={teams}
      />
    );
    const { unmount } = renderWithPreferences(calendarOf(meetingFixture()), {
      timeFormat: "12h",
    });

    await findGrid();
    expect(timesShown()).toHaveLength(24);
    expect(timesShown()[0]).toBe("8 am");
    expect(timesShown().at(-1)).toBe("7:30 pm");
    unmount();

    renderWithPreferences(calendarOf(early), { timeFormat: "12h" });

    await findGrid();
    expect(timesShown()).toHaveLength(48);
    expect(timesShown()[0]).toBe("12 am");
    expect(timesShown().at(-1)).toBe("11:30 pm");
    expect(
      placeOf(
        screen.getByRole("button", {
          name: "Grace Hopper, Sat 09/01 6:00 am–6:30 am",
        })
      )
    ).toEqual({ day: "Sat 9", time: "6 am" });
  });

  it("shows the event's own hours, or every hour once a meeting falls outside them", async () => {
    const event = eventFixture({ startTime: "10:00", endTime: "18:00" });
    const { unmount } = renderCalendar([meetingFixture()], event);

    await findGrid();
    expect(timesShown()).toHaveLength(16);
    expect(timesShown()[0]).toBe("10:00");
    expect(timesShown().at(-1)).toBe("17:30");
    unmount();

    // 09:00 in Singapore, before the event's hours but within the usual ones.
    const early = meetingFixture({
      startsAt: new Date("2027-01-09T01:00:00Z"),
      endsAt: new Date("2027-01-09T01:30:00Z"),
    });
    renderCalendar([early], event);

    await findGrid();
    expect(timesShown()).toHaveLength(48);
    expect(
      placeOf(
        screen.getByRole("button", {
          name: "Grace Hopper, Sat 09/01 09:00–09:30",
        })
      )
    ).toEqual({ day: "Sat 9", time: "09:00" });
  });

  // Paging starts on the event's first day, a Saturday here, whatever day weeks start on.
  it("pages by the event's days, not the person's week", async () => {
    renderWithPreferences(
      <MeetingCalendar
        event={eventFixture()}
        meetings={[meetingFixture()]}
        teams={teams}
      />,
      { weekStart: "sunday" }
    );

    const [, firstDay] = await screen.findAllByRole("columnheader");

    expect(firstDay?.textContent).toBe("Sat 9");
  });

  describe("on a phone", () => {
    const LEFT = -120;
    const RIGHT = 120;

    const dayRow = () => screen.getByRole("group", { name: "Days" });
    const findScroller = async () =>
      (await findGrid()).parentElement as HTMLElement;
    const daysOnScreen = () =>
      within(dayRow())
        .getAllByRole("button")
        .filter((button) => button.getAttribute("aria-current") === "true")
        .map((button) => button.getAttribute("aria-label"));
    // Any cell of the days shown will do.
    const swipeGrid = (x: number) => {
      const [touched] = screen.getAllByRole("cell").slice(-1);

      swipe(touched as Element, x);
    };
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

    it("still shows seven days, with a row of buttons to reach them", async () => {
      renderCalendar();

      await findGrid();
      expect(daysShown()).toEqual(FIRST_WEEK);
      expect(
        within(dayRow())
          .getAllByRole("button")
          .map((button) => button.getAttribute("aria-label"))
      ).toEqual([
        "Show Sat 09/01",
        "Show Sun 10/01",
        "Show Mon 11/01",
        "Show Tue 12/01",
        "Show Wed 13/01",
        "Show Thu 14/01",
        "Show Fri 15/01",
      ]);
    });

    it("swipes to the weeks either side, and no further than the event", async () => {
      renderCalendar();
      await findGrid();

      swipeGrid(RIGHT);
      expect(daysShown()).toEqual(FIRST_WEEK);

      swipeGrid(LEFT);
      expect(daysShown()).toEqual(SECOND_WEEK);

      swipeGrid(LEFT);
      expect(daysShown()).toEqual(LAST_WEEK);

      swipeGrid(LEFT);
      expect(daysShown()).toEqual(LAST_WEEK);

      swipeGrid(RIGHT);
      expect(daysShown()).toEqual(SECOND_WEEK);
    });

    it("swipes from a meeting as from an empty cell", async () => {
      renderCalendar();

      swipe(
        await screen.findByRole("button", { name: `Grace Hopper, ${NAME}` }),
        LEFT
      );

      expect(daysShown()).toEqual(SECOND_WEEK);
    });

    it("stays on this week until a swipe goes past its last day", async () => {
      renderCalendar();
      await findGrid();

      scrolledTo(200);
      swipeGrid(LEFT);
      expect(daysShown()).toEqual(FIRST_WEEK);

      scrolledTo(400);
      swipeGrid(LEFT);
      expect(daysShown()).toEqual(SECOND_WEEK);
    });

    it("slides the row of days to the next week", async () => {
      const layout = fakeSidewaysScroll(390);

      try {
        renderCalendar();
        await findGrid();

        slidePages(dayRow(), 1);

        await waitFor(() => {
          expect(daysShown()).toEqual(SECOND_WEEK);
        });
      } finally {
        layout.restore();
      }
    });

    describe("opening on today", () => {
      // Seven days, two on screen: 400px of scrolling takes five steps of 80px.
      const LAST_DAYS = 400;
      let layout: ReturnType<typeof fakeSidewaysScroll>;

      beforeEach(() => {
        layout = fakeSidewaysScroll(300, 700);
      });

      afterEach(() => {
        layout.restore();
      });

      it.each([
        {
          now: "2027-01-12T04:00:00Z",
          where: "first of the two, in the first week",
          left: 240,
          onScreen: ["Show Tue 12/01", "Show Wed 13/01"],
        },
        {
          now: "2027-01-20T04:00:00Z",
          where: "first of the two, in a later week",
          left: 320,
          onScreen: ["Show Wed 20/01", "Show Thu 21/01"],
        },
        {
          now: "2027-01-22T04:00:00Z",
          where: "second of the two, on the week's last day",
          left: LAST_DAYS,
          onScreen: ["Show Thu 21/01", "Show Fri 22/01"],
        },
      ])("shows today $where", async ({ left, now, onScreen }) => {
        vi.setSystemTime(new Date(now));
        renderCalendar();

        const scroller = await findScroller();
        expect(daysOnScreen()).toEqual(onScreen);
        expect(scroller.scrollLeft).toBe(left);
      });

      it("opens today's week at its first or last days when moved back to", async () => {
        vi.setSystemTime(new Date("2027-01-19T04:00:00Z"));
        renderCalendar();

        const opened = await findScroller();
        expect(daysOnScreen()).toEqual(["Show Tue 19/01", "Show Wed 20/01"]);

        scrollSideways(opened, LAST_DAYS);
        swipeGrid(LEFT);
        expect(daysShown()).toEqual(LAST_WEEK);

        swipeGrid(RIGHT);
        expect(daysShown()).toEqual(SECOND_WEEK);
        expect(daysOnScreen()).toEqual(["Show Thu 21/01", "Show Fri 22/01"]);
        expect((await findScroller()).scrollLeft).toBe(LAST_DAYS);

        press("Previous days");
        press("Next days");
        expect(daysShown()).toEqual(SECOND_WEEK);
        expect(daysOnScreen()).toEqual(["Show Sat 16/01", "Show Sun 17/01"]);
        expect((await findScroller()).scrollLeft).toBe(0);
      });
    });

    describe("moving to other days", () => {
      // Three pages of the week row, or seven days with two on screen.
      const PAGE = 300;
      const LAST_DAYS = 600;
      const PART_WAY = 240;
      // Four weeks, the last of them one day long, so the middle two have weeks either side.
      const event = eventFixture({ endsOn: "2027-01-30" });
      const WEEKS = [
        {
          first: ["Show Sat 09/01", "Show Sun 10/01"],
          last: ["Show Thu 14/01", "Show Fri 15/01"],
          rowLeft: 0,
        },
        {
          first: ["Show Sat 16/01", "Show Sun 17/01"],
          last: ["Show Thu 21/01", "Show Fri 22/01"],
          rowLeft: PAGE,
        },
        {
          first: ["Show Sat 23/01", "Show Sun 24/01"],
          last: ["Show Thu 28/01", "Show Fri 29/01"],
          rowLeft: PAGE,
        },
        {
          first: ["Show Sat 30/01"],
          last: ["Show Sat 30/01"],
          rowLeft: PAGE,
        },
      ];
      const THIRD_WEEK = [
        "Sat 23",
        "Sun 24",
        "Mon 25",
        "Tue 26",
        "Wed 27",
        "Thu 28",
        "Fri 29",
      ];
      let layout: ReturnType<typeof fakeSidewaysScroll>;

      // The copy of the headings that stays on screen, hidden from assistive tech.
      const pinnedHeadings = () => {
        const grid = screen.getByRole("table");
        const copy = screen
          .getAllByRole("table", { hidden: true })
          .find((table) => table !== grid);

        return copy?.parentElement as HTMLElement;
      };

      const scroller = () => screen.getByRole("table").parentElement as Element;
      // The row reports its rest outside React's own events.
      const slideWeekRow = (pages: number) => {
        act(() => slidePages(dayRow(), pages));
      };

      beforeEach(() => {
        layout = fakeSidewaysScroll(PAGE, 3 * PAGE);
      });

      afterEach(() => {
        layout.restore();
      });

      // Everything that gives the calendar its height.
      const timetableParts = () => {
        const table = within(screen.getByRole("table"));

        return {
          scroller: [scroller()],
          table: [screen.getByRole("table")],
          daysRow: [dayRow()],
          columnHeadings: table.getAllByRole("columnheader"),
          rows: table.getAllByRole("row"),
          rowHeadings: table.getAllByRole("rowheader"),
          cells: table.getAllByRole("cell"),
          pinnedCells: within(pinnedHeadings()).getAllByRole("cell", {
            hidden: true,
          }),
        };
      };
      type Parts = ReturnType<typeof timetableParts>;
      // How many of each part in `these` are not among `others`.
      const missingFrom = (others: Parts, these: Parts) =>
        Object.fromEntries(
          Object.entries(these).map(([part, elements]) => {
            const known = new Set<Element>(Object.values(others).flat());

            return [part, elements.filter((one) => !known.has(one)).length];
          })
        );
      const NONE = {
        scroller: 0,
        table: 0,
        daysRow: 0,
        columnHeadings: 0,
        rows: 0,
        rowHeadings: 0,
        cells: 0,
        pinnedCells: 0,
      };

      // Taking any of it out, even to put the same again in, leaves the page briefly shorter,
      // which makes a phone jump to the top.
      it("keeps the same timetable in the page, so it stays where it was scrolled to", async () => {
        renderCalendar([meetingFixture(), later], event);
        await findGrid();
        const opened = timetableParts();
        const expectSameParts = () => {
          const now = timetableParts();
          expect(missingFrom(now, opened)).toEqual(NONE);
          expect(missingFrom(opened, now)).toEqual(NONE);
        };

        press("Next days");
        expect(daysShown()).toEqual(SECOND_WEEK);
        expectSameParts();

        scrollSideways(scroller(), LAST_DAYS);
        swipeGrid(LEFT);
        expect(daysShown()).toEqual(THIRD_WEEK);
        expectSameParts();

        slideWeekRow(-1);
        expect(daysShown()).toEqual(SECOND_WEEK);
        expectSameParts();
      });

      it("only takes out the columns a shorter week no longer has", async () => {
        vi.setSystemTime(new Date("2027-01-23T04:00:00Z"));
        renderCalendar([], event);
        await findGrid();
        expect(daysShown()).toEqual(THIRD_WEEK);
        const full = timetableParts();

        press("Next days");
        expect(daysShown()).toEqual(["Sat 30"]);

        const short = timetableParts();
        expect(missingFrom(full, short)).toEqual(NONE);
        expect(short.rows).toHaveLength(full.rows.length);
      });

      it("moves one week a slide, however late the row reports its rest", async () => {
        renderCalendar([], event);
        await findGrid();
        vi.useFakeTimers({
          now: new Date("2026-12-28T04:00:00Z"),
          toFake: ["Date", "setTimeout", "clearTimeout"],
        });

        const slideByFinger = (pages: number) => {
          const row = dayRow();

          touchDown(row);
          scrollSideways(row, row.scrollLeft + pages * PAGE);
          touchUp(row, -pages * PAGE);
          act(() => comeToRest(row));
        };
        // The pause after the finger lifts runs out, then the browser reports the rest again.
        const restLate = () => {
          act(() => vi.advanceTimersByTime(1000));
          act(() => comeToRest(dayRow()));
        };

        for (const { pages, week } of [
          { pages: 1, week: SECOND_WEEK },
          { pages: 1, week: THIRD_WEEK },
          { pages: -1, week: SECOND_WEEK },
          { pages: -1, week: FIRST_WEEK },
        ]) {
          slideByFinger(pages);
          expect(daysShown()).toEqual(week);

          restLate();
          expect(daysShown()).toEqual(week);
        }
      });

      it.each([
        {
          how: "the arrow",
          scroll: scrollSideways,
          move: () => press("Next days"),
        },
        {
          how: "a swipe",
          scroll: scrollByFinger,
          move: () => swipeGrid(LEFT),
        },
        {
          how: "the week row",
          scroll: scrollSideways,
          move: () => slideWeekRow(1),
        },
      ])(
        "opens each later week at its first days with $how",
        async ({ move, scroll }) => {
          renderCalendar([], event);
          await findGrid();

          for (const { first, rowLeft } of WEEKS.slice(1)) {
            scroll(scroller(), LAST_DAYS);
            move();

            expect(daysOnScreen()).toEqual(first);
            expect(scroller().scrollLeft).toBe(0);
            expect(pinnedHeadings().scrollLeft).toBe(0);
            expect(dayRow().scrollLeft).toBe(rowLeft);
          }
        }
      );

      it.each([
        {
          how: "last days with a swipe",
          scroll: scrollByFinger,
          move: () => swipeGrid(RIGHT),
          from: 0,
          opensAt: "last" as const,
          left: LAST_DAYS,
        },
        {
          how: "last days with the week row",
          scroll: scrollSideways,
          move: () => slideWeekRow(-1),
          from: PART_WAY,
          opensAt: "last" as const,
          left: LAST_DAYS,
        },
        {
          how: "first days with the arrow",
          scroll: scrollSideways,
          move: () => press("Previous days"),
          from: PART_WAY,
          opensAt: "first" as const,
          left: 0,
        },
      ])(
        "opens each earlier week at its $how",
        async ({ from, left, move, opensAt, scroll }) => {
          vi.setSystemTime(new Date("2027-01-30T04:00:00Z"));
          renderCalendar([], event);
          await findGrid();
          expect(daysOnScreen()).toEqual(["Show Sat 30/01"]);

          for (const week of WEEKS.slice(0, -1).reverse()) {
            scroll(scroller(), from);
            move();

            expect(daysOnScreen()).toEqual(week[opensAt]);
            expect(scroller().scrollLeft).toBe(left);
            expect(pinnedHeadings().scrollLeft).toBe(left);
            expect(dayRow().scrollLeft).toBe(week.rowLeft);
          }
        }
      );

      // A phone goes on scrolling the grid after the finger that opened the week has lifted.
      describe("with scrolling left over from the swipe", () => {
        const FRAME_MS = 16;
        const QUIET_MS = 300;
        // Longer in all than the quiet moment, though no two are that far apart.
        const LEFTOVER_SCROLLS = 30;
        const [firstWeek, secondWeek] = WEEKS;

        const wait = (ms: number) => {
          act(() => vi.advanceTimersByTime(ms));
        };
        const expectShown = (days: string[] | undefined, left: number) => {
          expect(scroller().scrollLeft).toBe(left);
          expect(pinnedHeadings().scrollLeft).toBe(left);
          expect(daysOnScreen()).toEqual(days);
        };
        const swipeToSecondWeek = () => {
          scrollByFinger(scroller(), LAST_DAYS);
          swipeGrid(LEFT);
          expect(daysShown()).toEqual(SECOND_WEEK);
        };
        const swipeBackToFirstWeek = () => {
          press("Next days");
          swipeGrid(RIGHT);
          expect(daysShown()).toEqual(FIRST_WEEK);
        };
        // Each scroll drags the grid further from where the week opened.
        const expectHeld = (days: string[] | undefined, left: number) => {
          const away = left === 0 ? 1 : -1;

          for (let scroll = 1; scroll <= LEFTOVER_SCROLLS; scroll += 1) {
            const drift = (scroll / LEFTOVER_SCROLLS) * LAST_DAYS;

            scrollSideways(scroller(), left + away * drift);
            wait(FRAME_MS);
            expectShown(days, left);
          }
        };

        beforeEach(async () => {
          renderCalendar([], event);
          await findGrid();
          vi.useFakeTimers({
            now: new Date("2026-12-28T04:00:00Z"),
            toFake: [
              "Date",
              "performance",
              "setTimeout",
              "clearTimeout",
              "requestAnimationFrame",
              "cancelAnimationFrame",
            ],
          });
        });

        it("stays at the last days after a swipe back", () => {
          swipeBackToFirstWeek();

          expectHeld(firstWeek?.last, LAST_DAYS);
        });

        it("stays at the first days after a swipe forward", () => {
          swipeToSecondWeek();

          expectHeld(secondWeek?.first, 0);
        });

        it("follows a new finger at once, and its own scrolling after it lifts", () => {
          swipeBackToFirstWeek();
          expectHeld(firstWeek?.last, LAST_DAYS);

          touchDown(scroller());
          scrollSideways(scroller(), PART_WAY);
          expectShown(["Show Mon 11/01", "Show Tue 12/01"], PART_WAY);

          touchUp(scroller(), 0);
          scrollSideways(scroller(), 0);
          expectShown(firstWeek?.first, 0);
        });

        it("goes at once to a day tapped in the week row", () => {
          swipeBackToFirstWeek();
          expectHeld(firstWeek?.last, LAST_DAYS);

          press("Show Mon 11/01");
          // The browser scrolls there by degrees.
          scrollSideways(scroller(), 480);
          expectShown(["Show Wed 13/01", "Show Thu 14/01"], 480);
          scrollSideways(scroller(), PART_WAY);
          expectShown(["Show Mon 11/01", "Show Tue 12/01"], PART_WAY);
        });

        it("scrolls without a touch once it has gone quiet, or if there was none", () => {
          swipeBackToFirstWeek();
          expectHeld(firstWeek?.last, LAST_DAYS);

          wait(QUIET_MS);
          scrollSideways(scroller(), PART_WAY);
          expectShown(["Show Mon 11/01", "Show Tue 12/01"], PART_WAY);

          swipeToSecondWeek();
          wait(QUIET_MS);
          scrollSideways(scroller(), PART_WAY);
          expectShown(["Show Mon 18/01", "Show Tue 19/01"], PART_WAY);
        });
      });
    });
  });
});
