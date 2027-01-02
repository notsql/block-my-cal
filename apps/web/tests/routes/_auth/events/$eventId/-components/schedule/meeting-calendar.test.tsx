import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MeetingCalendar } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-calendar";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../../render-with-router";
import { stubPhone } from "../../../../../../stub-phone";
import {
  comeToRest,
  dayWidth,
  fakeSidewaysScroll,
  finishGlide,
  scrollSideways,
  scrollToRest,
  slidePages,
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
const SHOWN_DAY = /^Show (?<weekday>\w+) 0?(?<date>\d+)/u;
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
    const WIDTH = 300;
    const DAY = dayWidth(WIDTH);
    const THIRD_WEEK = [
      "Sat 23",
      "Sun 24",
      "Mon 25",
      "Tue 26",
      "Wed 27",
      "Thu 28",
      "Fri 29",
    ];
    // Four weeks, the last of them one day long, so the middle two have weeks either side.
    const fourWeeks = eventFixture({ endsOn: "2027-01-30" });
    let layout: ReturnType<typeof fakeSidewaysScroll>;

    const dayRow = () => screen.getByRole("group", { name: "Days" });
    const scroller = () => screen.getByRole("table").parentElement as Element;
    const namesOf = (buttons: HTMLElement[]) =>
      buttons.map((button) => {
        const { groups } =
          SHOWN_DAY.exec(button.getAttribute("aria-label") ?? "") ?? {};

        return `${groups?.weekday} ${groups?.date}`;
      });
    // The row names the week's own days, while the grid runs on into the weeks either side.
    const week = () => namesOf(within(dayRow()).getAllByRole("button"));
    const daysOnScreen = () =>
      namesOf(within(dayRow()).queryAllByRole("button", { current: true }));
    // The row reports its rest outside React's own events.
    const slideWeekRow = (pages: number) => {
      act(() => slidePages(dayRow(), pages));
    };

    beforeEach(() => {
      stubPhone();
      layout = fakeSidewaysScroll(WIDTH);
    });

    afterEach(() => {
      layout.restore();
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("runs on into the next week, with its meetings and a row of this week's days", async () => {
      renderCalendar();
      await findGrid();

      expect(daysShown()).toEqual([...FIRST_WEEK, ...SECOND_WEEK]);
      expect(placeOf(screen.getByRole("button", { name: ALAN })).day).toBe(
        "Mon 18"
      );
      expect(week()).toEqual(FIRST_WEEK);
    });

    it("moves to the week the grid is scrolled to, and back", async () => {
      renderCalendar();
      await findGrid();

      scrollToRest(scroller(), 7 * DAY);
      expect(week()).toEqual(SECOND_WEEK);
      expect(daysOnScreen()).toEqual(["Sat 16", "Sun 17"]);

      scrollToRest(scroller(), 5 * DAY);
      expect(week()).toEqual(FIRST_WEEK);
      expect(daysOnScreen()).toEqual(["Thu 14", "Fri 15"]);
    });

    it.each([
      {
        now: "2027-01-12T04:00:00Z",
        where: "in the first week",
        left: 3 * DAY,
        onScreen: ["Tue 12", "Wed 13"],
      },
      {
        now: "2027-01-20T04:00:00Z",
        where: "in a later week",
        left: 11 * DAY,
        onScreen: ["Wed 20", "Thu 21"],
      },
    ])("opens on today $where", async ({ left, now, onScreen }) => {
      vi.setSystemTime(new Date(now));
      renderCalendar();
      await findGrid();

      expect(scroller().scrollLeft).toBe(left);
      expect(daysOnScreen()).toEqual(onScreen);
    });

    describe("moving to other days", () => {
      // The copy of the headings that stays on screen, hidden from assistive tech.
      const pinnedHeadings = () => {
        const grid = screen.getByRole("table");
        const copy = screen
          .getAllByRole("table", { hidden: true })
          .find((table) => table !== grid);

        return copy?.parentElement as HTMLElement;
      };

      // Everything that gives the calendar its height.
      const timetableParts = () => {
        const table = within(screen.getByRole("table"));

        return [
          scroller(),
          screen.getByRole("table"),
          pinnedHeadings(),
          dayRow(),
          ...table.getAllByRole("row"),
          ...table.getAllByRole("rowheader"),
        ];
      };

      // Taking any of it out, even to put the same again in, leaves the page briefly shorter,
      // which makes a phone jump to the top.
      it("keeps the same timetable in the page, so it stays where it was scrolled to", async () => {
        renderCalendar([meetingFixture(), later], fourWeeks);
        await findGrid();
        const opened = timetableParts();
        const expectSameParts = () => {
          const now = timetableParts();
          expect(now).toHaveLength(opened.length);
          expect(now.every((part, index) => part === opened[index])).toBe(true);
        };

        press("Next days");
        expect(week()).toEqual(SECOND_WEEK);
        expectSameParts();

        scrollToRest(scroller(), 13 * DAY);
        expect(week()).toEqual(SECOND_WEEK);
        scrollToRest(scroller(), 14 * DAY);
        expect(week()).toEqual(THIRD_WEEK);
        expectSameParts();

        slideWeekRow(-1);
        expect(week()).toEqual(SECOND_WEEK);
        expectSameParts();
      });

      it("moves one week a slide, however late the row reports its rest", async () => {
        renderCalendar([], fourWeeks);
        await findGrid();
        vi.useFakeTimers({
          now: new Date("2026-12-28T04:00:00Z"),
          toFake: ["Date", "setTimeout", "clearTimeout"],
        });

        const slideByFinger = (pages: number) => {
          const row = dayRow();

          touchDown(row);
          scrollSideways(row, row.scrollLeft + pages * WIDTH);
          touchUp(row, -pages * WIDTH);
          act(() => comeToRest(row));
        };
        // The pause after the finger lifts runs out, then the browser reports the rest again.
        const restLate = () => {
          act(() => vi.advanceTimersByTime(1000));
          act(() => comeToRest(dayRow()));
        };

        for (const { pages, days } of [
          { pages: 1, days: SECOND_WEEK },
          { pages: 1, days: THIRD_WEEK },
          { pages: -1, days: SECOND_WEEK },
          { pages: -1, days: FIRST_WEEK },
        ]) {
          slideByFinger(pages);
          expect(week()).toEqual(days);

          restLate();
          expect(week()).toEqual(days);
        }
      });

      it.each([
        {
          how: "the arrows",
          goOn: () => press("Next days"),
          goBack: () => press("Previous days"),
        },
        {
          how: "the week row",
          goOn: () => slideWeekRow(1),
          goBack: () => slideWeekRow(-1),
        },
      ])(
        "opens each week at its first days with $how, either way",
        async ({ goBack, goOn }) => {
          renderCalendar([], fourWeeks);
          await findGrid();

          for (const { move, left, onScreen, rowLeft } of [
            {
              move: goOn,
              left: 7 * DAY,
              onScreen: ["Sat 16", "Sun 17"],
              rowLeft: WIDTH,
            },
            {
              move: goOn,
              left: 7 * DAY,
              onScreen: ["Sat 23", "Sun 24"],
              rowLeft: WIDTH,
            },
            // The last day of all can only reach the right-hand side.
            {
              move: goOn,
              left: 6 * DAY,
              onScreen: ["Sat 30"],
              rowLeft: WIDTH,
            },
            {
              move: goBack,
              left: 7 * DAY,
              onScreen: ["Sat 23", "Sun 24"],
              rowLeft: WIDTH,
            },
            {
              move: goBack,
              left: 7 * DAY,
              onScreen: ["Sat 16", "Sun 17"],
              rowLeft: WIDTH,
            },
            {
              move: goBack,
              left: 0,
              onScreen: ["Sat 9", "Sun 10"],
              rowLeft: 0,
            },
          ]) {
            move();
            finishGlide(scroller());

            expect(daysOnScreen()).toEqual(onScreen);
            expect(scroller().scrollLeft).toBe(left);
            expect(pinnedHeadings().scrollLeft).toBe(left);
            expect(dayRow().scrollLeft).toBe(rowLeft);
          }
        }
      );
    });
  });
});
